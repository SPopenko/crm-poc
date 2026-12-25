import { withAuthorizationId } from "@/components/supabase/oauth-consent";
import type { AuthProvider } from "ra-core";
import { supabaseAuthProvider } from "ra-supabase-core";

import { canAccess } from "../commons/canAccess";
import { signFileUrls } from "./signedFiles";
import { getSupabaseClient } from "./supabase";

const getBaseAuthProvider = () =>
  supabaseAuthProvider(getSupabaseClient(), {
    getIdentity: async () => {
      const sale = await getSale();

      if (sale == null) {
        throw new Error();
      }

      return {
        id: sale.id,
        fullName: `${sale.first_name} ${sale.last_name}`,
        avatar: await signFileUrls(sale.avatar?.src),
      };
    },
  });

// To speed up checks, we cache the initialization state in the local storage.
// It is cleared on logout.
const IS_INITIALIZED_CACHE_KEY = "RaStore.auth.is_initialized";
const CURRENT_SALE_CACHE_KEY = "RaStore.auth.current_sale";

function getLocalStorage(): Storage | null {
  if (typeof window !== "undefined" && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export async function getIsInitialized() {
  const storage = getLocalStorage();
  const cachedValue = storage?.getItem(IS_INITIALIZED_CACHE_KEY);
  if (cachedValue != null) {
    return cachedValue === "true";
  }

  const { data } = await getSupabaseClient()
    .from("init_state")
    .select("is_initialized");
  const isInitialized = data?.at(0)?.is_initialized > 0;

  if (isInitialized) {
    storage?.setItem(IS_INITIALIZED_CACHE_KEY, "true");
  }

  return isInitialized;
}

// The sale is kept in memory only, and briefly, so that a change of role or a
// disabled account takes effect without signing out.
const CURRENT_SALE_TTL_MS = 60_000;
let cachedSale: { userId: string; sale: any; expiresAt: number } | null = null;

const getSale = async () => {
  const { data: dataSession, error: errorSession } =
    await getSupabaseClient().auth.getSession();

  // Shouldn't happen after login but just in case
  const userId = dataSession?.session?.user?.id;
  if (userId == null || errorSession) {
    return undefined;
  }

  if (cachedSale?.userId === userId && cachedSale.expiresAt > Date.now()) {
    return cachedSale.sale;
  }

  const { data: dataSale, error: errorSale } = await getSupabaseClient()
    .from("sales")
    .select("id, first_name, last_name, avatar, administrator")
    .match({ user_id: userId })
    .single();

  // A disabled account reads no rows
  if (dataSale == null || errorSale) {
    return undefined;
  }

  cachedSale = {
    userId,
    sale: dataSale,
    expiresAt: Date.now() + CURRENT_SALE_TTL_MS,
  };
  return dataSale;
};

function clearCache() {
  cachedSale = null;
  const storage = getLocalStorage();
  storage?.removeItem(IS_INITIALIZED_CACHE_KEY);
  // Written by earlier versions
  storage?.removeItem(CURRENT_SALE_CACHE_KEY);
}

export const getAuthProvider = (): AuthProvider => {
  const baseAuthProvider = getBaseAuthProvider();
  return {
    ...baseAuthProvider,
    login: async (params) => {
      if (params.ssoDomain) {
        const { error } = await getSupabaseClient().auth.signInWithSSO({
          domain: params.ssoDomain,
        });
        if (error) {
          throw error;
        }
        return;
      }
      return baseAuthProvider.login(params);
    },
    logout: async () => {
      clearCache();
      // Preserve independent MCP OAuth and other browser sessions.
      const { error } = await getSupabaseClient().auth.signOut({
        scope: "local",
      });
      if (error) {
        throw error;
      }
    },
    checkAuth: async (params) => {
      // Users are on the set-password page, nothing to do
      if (
        window.location.pathname === "/set-password" ||
        window.location.hash.includes("#/set-password")
      ) {
        return;
      }
      // Users are on the forgot-password page, nothing to do
      if (
        window.location.pathname === "/forgot-password" ||
        window.location.hash.includes("#/forgot-password")
      ) {
        return;
      }
      // Users are on the sign-up page, nothing to do
      if (
        window.location.pathname === "/sign-up" ||
        window.location.hash.includes("#/sign-up")
      ) {
        return;
      }

      const isInitialized = await getIsInitialized();

      if (!isInitialized) {
        await getSupabaseClient().auth.signOut({ scope: "local" });
        throw {
          redirectTo: "/sign-up",
          message: false,
        };
      }

      return baseAuthProvider.checkAuth(params);
    },
    canAccess: async (params) => {
      const isInitialized = await getIsInitialized();
      if (!isInitialized) return false;

      // Get the current user
      const sale = await getSale();
      if (sale == null) return false;

      // Compute access rights from the sale role
      const role = sale.administrator ? "admin" : "user";
      return canAccess(role, params);
    },
    getAuthorizationDetails(authorizationId: string) {
      return withAuthorizationId(authorizationId, () =>
        getSupabaseClient().auth.oauth.getAuthorizationDetails(authorizationId),
      );
    },
    approveAuthorization(authorizationId: string) {
      return withAuthorizationId(authorizationId, () =>
        getSupabaseClient().auth.oauth.approveAuthorization(authorizationId),
      );
    },
    denyAuthorization(authorizationId: string) {
      return withAuthorizationId(authorizationId, () =>
        getSupabaseClient().auth.oauth.denyAuthorization(authorizationId),
      );
    },
  };
};

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";
import { config } from "../../root/config";
import { acceptSsoSession } from "./ssoSession";

let supabaseClient: SupabaseClient | null = null;

export const getSupabaseClient = () => {
  if (!supabaseClient) {
    supabaseClient = createClient(
      config.supabaseUrl!,
      config.supabasePublishableKey!,
      {
        // Only single sign-on returns a session in the app URL. Invitation and
        // recovery links go through auth-callback.html, so tokens found in any
        // other link must not replace the current session.
        auth: {
          detectSessionInUrl: config.googleWorkplaceDomain
            ? acceptSsoSession
            : false,
        },
      },
    );
  }
  return supabaseClient;
};

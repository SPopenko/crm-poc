import type { Identifier } from "ra-core";
import { useGetIdentity, useStore } from "ra-core";

export type DashboardScope = "mine" | "everyone";

export const DASHBOARD_SCOPE_STORE_KEY = "dashboard.scope";

export interface DashboardScopeValue {
  scope: DashboardScope;
  setScope: (scope: DashboardScope) => void;
  /** The sales id to filter on, or undefined for everyone */
  salesId: Identifier | undefined;
  /** False until the identity needed by "Mine" is known */
  isReady: boolean;
}

/** The Mine / Everyone toggle, persisted in the store, shared by every widget */
export const useDashboardScope = (): DashboardScopeValue => {
  const [scope, setScope] = useStore<DashboardScope>(
    DASHBOARD_SCOPE_STORE_KEY,
    "mine",
  );
  const { identity } = useGetIdentity();
  const isMine = scope !== "everyone";
  return {
    scope: isMine ? "mine" : "everyone",
    setScope,
    salesId: isMine ? identity?.id : undefined,
    isReady: !isMine || identity?.id != null,
  };
};

/** A filter on the recruiter field, empty for everyone */
export const scopeFilter = (
  field: string,
  salesId: Identifier | undefined,
): Record<string, Identifier> => (salesId == null ? {} : { [field]: salesId });

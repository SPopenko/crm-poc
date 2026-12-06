import { useGetIdentity, useTranslate } from "ra-core";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import type { DashboardScope } from "./useDashboardScope";
import { useDashboardScope } from "./useDashboardScope";

const greetingKey = (hour: number) =>
  hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";

/** "Good morning, Jane" and the Mine / Everyone toggle */
export const DashboardHeader = () => {
  const translate = useTranslate();
  const { identity } = useGetIdentity();
  const firstName = identity?.fullName?.split(" ")[0] ?? "";
  const key = greetingKey(new Date().getHours());
  const defaults = {
    morning: "Good morning",
    afternoon: "Good afternoon",
    evening: "Good evening",
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold">
        {translate(`crm.dashboard.greeting.${key}`, { _: defaults[key] })}
        {firstName ? `, ${firstName}` : ""}
      </h1>
      <DashboardScopeToggle />
    </div>
  );
};

export const DashboardScopeToggle = () => {
  const translate = useTranslate();
  const { scope, setScope } = useDashboardScope();
  return (
    <ToggleGroup
      value={[scope]}
      onValueChange={([value]) => value && setScope(value as DashboardScope)}
      variant="outline"
      spacing={0}
      aria-label={translate("crm.dashboard.scope.label", { _: "Scope" })}
    >
      <ToggleGroupItem value="mine">
        {translate("crm.dashboard.scope.mine", { _: "Mine" })}
      </ToggleGroupItem>
      <ToggleGroupItem value="everyone">
        {translate("crm.dashboard.scope.everyone", { _: "Everyone" })}
      </ToggleGroupItem>
    </ToggleGroup>
  );
};

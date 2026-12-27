import { useRefresh, useTranslate } from "ra-core";

import { EditSheet } from "../misc/EditSheet";
import type { VacancySummary } from "../types";
import { VacancyInputs } from "./VacancyInputs";

export interface VacancyEditSheetProps {
  vacancy: VacancySummary;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Edit sheet of a vacancy: the same form as Create. Status changes go through
 * the vacancy page status menu, so closing offers to decline the rest.
 */
export const VacancyEditSheet = ({
  vacancy,
  open,
  onOpenChange,
}: VacancyEditSheetProps) => {
  const translate = useTranslate();
  const refresh = useRefresh();
  if (!open) return null;
  return (
    <EditSheet
      resource="vacancies"
      id={vacancy.id}
      open={open}
      onOpenChange={onOpenChange}
      mutationMode="pessimistic"
      redirect={false}
      title={translate("resources.vacancies.action.edit", {
        _: "Edit vacancy",
      })}
      mutationOptions={{
        onSuccess: () => {
          refresh();
          onOpenChange(false);
        },
      }}
    >
      <VacancyInputs showStatus={false} />
    </EditSheet>
  );
};

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { VacancySummary } from "../types";
import { isClosingStatus, VACANCY_STATUSES } from "./vacancyModel";
import type { ClosingStatus } from "./closeVacancy";
import { useVacancyPermissions } from "./useVacancyPermissions";
import { VacancyCloseDialog } from "./VacancyCloseDialog";

/**
 * Status select of the vacancy page. Only Filled and Cancelled can be picked,
 * by the working recruiter or an administrator: both ask for a closure
 * reason. A closed vacancy is never reopened, so its select is read-only.
 */
export const VacancyStatusMenu = ({ vacancy }: { vacancy: VacancySummary }) => {
  const translate = useTranslate();
  const { canWork } = useVacancyPermissions(vacancy);
  const [closing, setClosing] = useState<ClosingStatus | null>(null);

  const label = (status: string) =>
    translate(`resources.vacancies.statuses.${status}`, { _: status });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          disabled={!canWork}
          render={
            <Button
              variant="outline"
              size="sm"
              aria-label={translate("resources.vacancies.fields.status")}
            />
          }
        >
          {label(vacancy.status)}
          <ChevronDown className="h-4 w-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {VACANCY_STATUSES.map((status) => (
            <DropdownMenuItem
              key={status}
              className="cursor-pointer"
              disabled={status === vacancy.status}
              onClick={() => {
                if (isClosingStatus(status)) setClosing(status);
              }}
            >
              {label(status)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {closing ? (
        <VacancyCloseDialog
          vacancy={vacancy}
          status={closing}
          onClose={() => setClosing(null)}
        />
      ) : null}
    </>
  );
};

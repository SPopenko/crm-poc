import { useState } from "react";
import {
  useDataProvider,
  useGetMany,
  useListContext,
  useNotify,
  useRefresh,
  useTranslate,
} from "ra-core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { allSettledInBatches } from "@/lib/allSettledInBatches";

import type { CrmDataProvider } from "../../providers/types";
import { useConfigurationContext } from "../../root/ConfigurationContext";
import { VACANCY_FILLED_CLOSURE_REASON } from "../../root/defaultConfiguration";
import type { VacancySummary } from "../../types";
import {
  closeVacancy,
  DECLINE_REASON_BY_STATUS,
  type ClosingStatus,
} from "../closeVacancy";
import { partitionForClose } from "./bulkRights";
import { useBulkRecruiter } from "./useBulkRecruiter";

const STATUSES: ClosingStatus[] = ["filled", "cancelled"];

/**
 * Bulk close: set the selected vacancies to Filled or Cancelled with a closure
 * reason, reusing closeVacancy (the same logic and the same "decline the
 * candidates still in the pipeline" opt-out as the vacancy page, D21).
 */
export const VacancyBulkCloseDialog = ({
  onClose,
}: {
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const recruiter = useBulkRecruiter();
  const { closureReasons, rejectionReasons } = useConfigurationContext();
  const { selectedIds, onUnselectItems } = useListContext();
  const { data: selected = [] } = useGetMany<VacancySummary>(
    "vacancies_summary",
    {
      ids: selectedIds,
    },
  );
  const [status, setStatus] = useState<ClosingStatus>("filled");
  const reasons = closureReasons.filter((reason) =>
    status === "filled"
      ? reason.value === VACANCY_FILLED_CLOSURE_REASON
      : reason.value !== VACANCY_FILLED_CLOSURE_REASON,
  );
  const [pickedReason, setPickedReason] = useState<string | undefined>();
  const closureReason = reasons.some((reason) => reason.value === pickedReason)
    ? pickedReason
    : reasons[0]?.value;
  const [declineRest, setDeclineRest] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const eligible = recruiter ? partitionForClose(selected, recruiter) : null;
  const activeCount = (eligible?.allowed ?? []).reduce(
    (sum, vacancy) => sum + (vacancy.active_count ?? 0),
    0,
  );
  const declineValue = DECLINE_REASON_BY_STATUS[status];
  const declineLabel =
    rejectionReasons.find((item) => item.value === declineValue)?.label ??
    declineValue;
  const statusLabel = (value: ClosingStatus) =>
    translate(`resources.vacancies.statuses.${value}`, { _: value });

  const handleConfirm = async () => {
    if (!eligible || !closureReason) return;
    setIsSaving(true);
    const results = await allSettledInBatches(eligible.allowed, (vacancy) =>
      closeVacancy(dataProvider, {
        vacancyId: vacancy.id,
        status,
        closureReason,
        declineRest: declineRest && (vacancy.active_count ?? 0) > 0,
      }),
    );
    const failed = results.filter((item) => item.status === "rejected").length;
    notify("resources.vacancies.bulk.closed", {
      type: failed ? "warning" : "success",
      multiLine: true,
      messageArgs: {
        smart_count: eligible.allowed.length - failed,
        status: statusLabel(status),
        skipped: eligible.skipped.length + failed,
        _: "%{smart_count} vacancy set to %{status}, %{skipped} skipped |||| %{smart_count} vacancies set to %{status}, %{skipped} skipped",
      },
    });
    onUnselectItems();
    refresh();
    setIsSaving(false);
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.vacancies.bulk.close_title", {
              smart_count: selectedIds.length,
              _: "Close %{smart_count} vacancy |||| Close %{smart_count} vacancies",
            })}
          </DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label>{translate("resources.vacancies.fields.status")} *</Label>
          <div
            role="radiogroup"
            aria-label={translate("resources.vacancies.fields.status")}
            className="flex gap-2"
          >
            {STATUSES.map((value) => (
              <Button
                key={value}
                type="button"
                role="radio"
                aria-checked={status === value}
                size="sm"
                variant={status === value ? "default" : "outline"}
                onClick={() => setStatus(value)}
              >
                {statusLabel(value)}
              </Button>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label>
            {translate("resources.vacancies.close.reason", {
              _: "Closure reason",
            })}{" "}
            *
          </Label>
          <div
            role="radiogroup"
            aria-label={translate("resources.vacancies.close.reason", {
              _: "Closure reason",
            })}
            className="flex flex-wrap gap-2"
          >
            {reasons.map((reason) => (
              <Button
                key={reason.value}
                type="button"
                role="radio"
                aria-checked={closureReason === reason.value}
                size="sm"
                variant={closureReason === reason.value ? "default" : "outline"}
                className="rounded-full"
                onClick={() => setPickedReason(reason.value)}
              >
                {reason.label}
              </Button>
            ))}
          </div>
        </div>
        {activeCount > 0 ? (
          <div className="flex flex-col gap-1">
            <div className="font-medium">
              {translate("resources.vacancies.close.still_in_funnel", {
                smart_count: activeCount,
                _: "%{smart_count} candidate is still in the funnel |||| %{smart_count} candidates are still in the funnel",
              })}
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="vacancy-bulk-close-decline-rest"
                checked={declineRest}
                onCheckedChange={(checked) => setDeclineRest(checked === true)}
              />
              <Label htmlFor="vacancy-bulk-close-decline-rest">
                {translate("resources.vacancies.close.decline_rest", {
                  reason: declineLabel,
                  _: 'Decline them with reason "%{reason}"',
                })}
              </Label>
            </div>
            <div className="text-xs text-muted-foreground">
              {translate("resources.vacancies.close.unchecked_help", {
                _: "Unchecked: they stay in their stage and you can add them to another vacancy from Candidates.",
              })}
            </div>
          </div>
        ) : null}
        {eligible && eligible.skipped.length > 0 ? (
          <div className="text-sm text-muted-foreground">
            {translate("resources.vacancies.bulk.skipped_note", {
              smart_count: eligible.skipped.length,
              _: "%{smart_count} selected vacancy will be skipped: only the working recruiter or an administrator closes an Active vacancy. |||| %{smart_count} selected vacancies will be skipped: only the working recruiter or an administrator closes an Active vacancy.",
            })}
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isSaving || !closureReason || !eligible?.allowed.length}
          >
            {translate("resources.vacancies.bulk.close_confirm", {
              _: "Close vacancies",
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

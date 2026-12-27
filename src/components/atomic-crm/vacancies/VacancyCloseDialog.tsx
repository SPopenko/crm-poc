import { useState } from "react";
import { useDataProvider, useNotify, useRefresh, useTranslate } from "ra-core";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

import type { CrmDataProvider } from "../providers/types";
import { VACANCY_FILLED_CLOSURE_REASON } from "../root/defaultConfiguration";
import { useConfigurationContext } from "../root/ConfigurationContext";
import type { VacancySummary } from "../types";
import {
  closeVacancy,
  DECLINE_REASON_BY_STATUS,
  type ClosingStatus,
} from "./closeVacancy";

/**
 * Set a vacancy to Filled or Cancelled: pick a closure reason (Settings) and
 * choose whether the candidates still in the pipeline are declined.
 */
export const VacancyCloseDialog = ({
  vacancy,
  status,
  onClose,
}: {
  vacancy: VacancySummary;
  status: ClosingStatus;
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const { closureReasons, rejectionReasons } = useConfigurationContext();
  const reasons = closureReasons.filter((reason) =>
    status === "filled"
      ? reason.value === VACANCY_FILLED_CLOSURE_REASON
      : reason.value !== VACANCY_FILLED_CLOSURE_REASON,
  );
  const [closureReason, setClosureReason] = useState<string | undefined>(
    reasons[0]?.value,
  );
  const [declineRest, setDeclineRest] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const declineReasonValue = DECLINE_REASON_BY_STATUS[status];
  const declineReasonLabel =
    rejectionReasons.find((item) => item.value === declineReasonValue)?.label ??
    declineReasonValue;
  const activeCount = vacancy.active_count ?? 0;
  const statusLabel = translate(`resources.vacancies.statuses.${status}`, {
    _: status,
  });

  const handleConfirm = async () => {
    if (!closureReason) return;
    setIsSaving(true);
    try {
      const { rejectedCount } = await closeVacancy(dataProvider, {
        vacancyId: vacancy.id,
        status,
        closureReason,
        declineRest: declineRest && activeCount > 0,
      });
      notify("resources.vacancies.close.done", {
        type: "success",
        messageArgs: {
          smart_count: rejectedCount,
          status: statusLabel,
          _: "Vacancy set to %{status}, %{smart_count} candidate declined |||| Vacancy set to %{status}, %{smart_count} candidates declined",
        },
      });
      refresh();
      onClose();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {translate("resources.vacancies.close.title", {
              title: vacancy.title,
              status: statusLabel,
              _: 'Set "%{title}" to %{status}',
            })}
          </DialogTitle>
          <DialogDescription>
            {translate("resources.vacancies.close.description", {
              _: "Pick a reason (Settings). A vacancy that is no longer Active cannot be reopened.",
            })}
          </DialogDescription>
        </DialogHeader>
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
              onClick={() => setClosureReason(reason.value)}
            >
              {reason.label}
            </Button>
          ))}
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
                id="vacancy-close-decline-rest"
                checked={declineRest}
                onCheckedChange={(checked) => setDeclineRest(checked === true)}
              />
              <Label htmlFor="vacancy-close-decline-rest">
                {translate("resources.vacancies.close.decline_rest", {
                  reason: declineReasonLabel,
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
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            {translate("ra.action.cancel")}
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isSaving || !closureReason}
          >
            {translate("resources.vacancies.close.confirm", {
              status: statusLabel,
              _: "Set %{status}",
            })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

import { useState } from "react";
import { useDataProvider, useNotify, useTranslate } from "ra-core";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { CrmDataProvider } from "../../providers/types";
import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Placeholder: salary and start date, then placeApplication (fee, guarantee
 * and credited recruiter use their defaults). E07 replaces it with the full
 * Placement dialog (flows.md §5).
 */
export const PlacementDialog = ({
  application,
  skippable,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const [salary, setSalary] = useState("");
  const [startDate, setStartDate] = useState(
    new Date(Date.now() + 30 * DAY_MS).toISOString().slice(0, 10),
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      await dataProvider.placeApplication({
        applicationId: application.id,
        salary: Number(salary),
        startDate,
      });
      onConfirm({ moved: true });
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        {
          type: "error",
        },
      );
      setIsSaving(false);
    }
  };

  return (
    <StageDialogFrame
      title={translate("crm.stage_move.placement_title", {
        name: candidateName(application),
      })}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      confirmDisabled={!salary || !startDate || isSaving}
      onConfirm={handleConfirm}
    >
      <div className="space-y-2">
        <Label htmlFor="placement-salary">
          {translate("resources.placements.fields.salary")}
        </Label>
        <Input
          id="placement-salary"
          type="number"
          value={salary}
          onChange={(event) => setSalary(event.target.value)}
        />
        <Label htmlFor="placement-start-date">
          {translate("resources.placements.fields.start_date")}
        </Label>
        <Input
          id="placement-start-date"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
      </div>
    </StageDialogFrame>
  );
};

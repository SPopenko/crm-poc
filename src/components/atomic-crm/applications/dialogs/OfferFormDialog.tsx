import { useState } from "react";
import {
  useDataProvider,
  useGetIdentity,
  useGetList,
  useGetOne,
  useNotify,
} from "ra-core";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { getSalaryPrefill } from "../../placements/placementFee";
import type { Contact, Job, Offer, OfferStatus } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { OFFER_STATUSES } from "./offerStatuses";
import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

const today = () => new Date().toISOString().slice(0, 10);

/**
 * Offer form in a dialog (flows.md §4): salary prefilled from the latest offer,
 * then the candidate's expected salary, then the job maximum. Used by the
 * stage-move Offer dialog (skippable) and by "New offer" in the panel.
 */
export const OfferFormDialog = ({
  application,
  skippable,
  onSkip,
  onCancel,
  onSaved,
}: Pick<StageDialogProps, "application" | "onCancel"> & {
  skippable: boolean;
  onSkip: () => void;
  onSaved: () => void;
}) => {
  const t = useApplicationTranslate();
  const { data: offers } = useGetList<Offer>("offers", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "created_at", order: "ASC" },
  });
  const { data: contact } = useGetOne<Contact>("contacts", {
    id: application.contact_id,
  });
  const { data: job } = useGetOne<Job>("jobs", { id: application.job_id });
  if (!offers || !contact || !job) return null;
  const prefill = getSalaryPrefill({
    latestOffer: offers.at(-1),
    expectedSalary: contact.expected_salary,
    job,
  });
  return (
    <OfferForm
      application={application}
      initialSalary={prefill != null ? String(prefill) : ""}
      initialStartDate={offers.at(-1)?.start_date ?? ""}
      title={t("offer_title", { name: candidateName(application) })}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      onSaved={onSaved}
    />
  );
};

const OfferForm = ({
  application,
  initialSalary,
  initialStartDate,
  title,
  skippable,
  onSkip,
  onCancel,
  onSaved,
}: {
  application: StageDialogProps["application"];
  initialSalary: string;
  initialStartDate: string;
  title: string;
  skippable: boolean;
  onSkip: () => void;
  onCancel: () => void;
  onSaved: () => void;
}) => {
  const t = useApplicationTranslate();
  const dataProvider = useDataProvider();
  const notify = useNotify();
  const { data: identity } = useGetIdentity();
  const [salary, setSalary] = useState(initialSalary);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [status, setStatus] = useState<OfferStatus>("extended");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await dataProvider.create<Offer>("offers", {
        data: {
          application_id: application.id,
          salary: Number(salary),
          start_date: startDate || null,
          status,
          extended_at: status === "extended" ? today() : null,
          responded_at:
            status === "accepted" ||
            status === "declined" ||
            status === "withdrawn"
              ? today()
              : null,
          notes: notes.trim() || null,
          sales_id: identity?.id ?? null,
          created_at: new Date().toISOString(),
        },
      });
      notify(t("offer_saved"), { type: "success" });
      onSaved();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
      setIsSaving(false);
    }
  };

  return (
    <StageDialogFrame
      title={title}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      confirmLabel={t("save")}
      confirmDisabled={!(Number(salary) > 0) || isSaving}
      onConfirm={handleSave}
    >
      <div className="space-y-2">
        <Label htmlFor="offer-salary">{t("offer_salary")}</Label>
        <Input
          id="offer-salary"
          type="number"
          min={0}
          value={salary}
          onChange={(event) => setSalary(event.target.value)}
        />
        <Label htmlFor="offer-start-date">{t("offer_start_date")}</Label>
        <Input
          id="offer-start-date"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <Label htmlFor="offer-status">{t("offer_status")}</Label>
        <select
          id="offer-status"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={status}
          onChange={(event) => setStatus(event.target.value as OfferStatus)}
        >
          {OFFER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`offer_status_${value}`)}
            </option>
          ))}
        </select>
        <Label htmlFor="offer-notes">{t("offer_notes")}</Label>
        <Textarea
          id="offer-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </div>
    </StageDialogFrame>
  );
};

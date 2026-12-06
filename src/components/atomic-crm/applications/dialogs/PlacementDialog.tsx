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

import {
  computePlacementTerms,
  getSalaryPrefill,
} from "../../placements/placementFee";
import type { CrmDataProvider } from "../../providers/types";
import { useConfigurationContext } from "../../root/ConfigurationContext";
import type { Company, Contact, Job, Offer, Sale } from "../../types";
import { salesName } from "../salesName";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { candidateName } from "./candidateName";
import { JobFilledDialog, type JobFilledChoice } from "./JobFilledDialog";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

const formatMoney = (value: number) =>
  new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);

/**
 * Placement dialog (flows.md §5, required): salary, start date, fee and
 * guarantee from the client's terms, credited recruiter. Confirm calls
 * placeApplication, which moves the card. Filling the last opening then offers
 * the job-filled dialog (flows.md §6).
 */
export const PlacementDialog = ({
  application,
  skippable,
  onConfirm,
  onSkip,
  onCancel,
}: StageDialogProps) => {
  const { data: job } = useGetOne<Job>("jobs", { id: application.job_id });
  const { data: company } = useGetOne<Company>(
    "companies",
    { id: job?.company_id as Company["id"] },
    { enabled: job != null },
  );
  const { data: contact } = useGetOne<Contact>("contacts", {
    id: application.contact_id,
  });
  const { data: offers } = useGetList<Offer>("offers", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "created_at", order: "ASC" },
  });
  const { data: sales } = useGetList<Sale>("sales", {
    pagination: { page: 1, perPage: 200 },
    sort: { field: "first_name", order: "ASC" },
  });
  const { data: identity } = useGetIdentity();
  if (!job || !company || !contact || !offers || !sales) return null;
  const latestOffer = offers.at(-1);
  const salary = getSalaryPrefill({
    latestOffer,
    expectedSalary: contact.expected_salary,
    job,
  });
  return (
    <PlacementForm
      application={application}
      job={job}
      company={company}
      offer={latestOffer}
      sales={sales}
      initialSalary={salary != null ? String(salary) : ""}
      initialStartDate={latestOffer?.start_date ?? ""}
      initialSalesId={String(job.sales_id ?? identity?.id ?? "")}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
};

const PlacementForm = ({
  application,
  job,
  company,
  offer,
  sales,
  initialSalary,
  initialStartDate,
  initialSalesId,
  skippable,
  onSkip,
  onCancel,
  onConfirm,
}: Pick<
  StageDialogProps,
  "application" | "skippable" | "onSkip" | "onCancel" | "onConfirm"
> & {
  job: Job;
  company: Company;
  offer?: Offer;
  sales: Sale[];
  initialSalary: string;
  initialStartDate: string;
  initialSalesId: string;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const configuration = useConfigurationContext();
  const [salary, setSalary] = useState(initialSalary);
  const [startDate, setStartDate] = useState(initialStartDate);
  const [percentText, setPercentText] = useState("");
  const [amountText, setAmountText] = useState("");
  const [salesId, setSalesId] = useState(initialSalesId);
  const [isSaving, setIsSaving] = useState(false);
  const [filled, setFilled] = useState(false);

  const terms = computePlacementTerms({
    salary: Number(salary) || 0,
    startDate,
    job,
    company,
    configuration,
    feePercentOverride: percentText !== "" ? Number(percentText) : undefined,
    feeAmountOverride: amountText !== "" ? Number(amountText) : undefined,
  });

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      const result = await dataProvider.placeApplication({
        applicationId: application.id,
        salary: Number(salary),
        startDate,
        feePercent: terms.feePercent,
        feeAmount: terms.feeAmount,
        guaranteeEndDate: terms.guaranteeEndDate,
        offerId: offer?.id ?? null,
        salesId: salesId || null,
      });
      notify(t("placed_notice"), { type: "success" });
      if (result.jobFilled && job.status !== "filled") {
        setFilled(true);
        setIsSaving(false);
        return;
      }
      onConfirm({ moved: true });
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
      setIsSaving(false);
    }
  };

  const handleFilledChoice = async (choice: JobFilledChoice) => {
    if (choice !== "not-now") {
      setIsSaving(true);
      try {
        await dataProvider.closeJobAsFilled({
          jobId: job.id,
          rejectOthers: choice === "reject-others",
        });
        notify(t("job_filled_done"), { type: "success" });
      } catch (error: unknown) {
        notify(
          error instanceof Error ? error.message : "ra.notification.http_error",
          { type: "error" },
        );
        setIsSaving(false);
        return;
      }
    }
    onConfirm({ moved: true });
  };

  if (filled) {
    return (
      <JobFilledDialog
        jobTitle={job.title}
        isBusy={isSaving}
        onChoose={handleFilledChoice}
      />
    );
  }

  return (
    <StageDialogFrame
      title={t("placement_title", { name: candidateName(application) })}
      skippable={skippable}
      onSkip={onSkip}
      onCancel={onCancel}
      confirmLabel={t("place")}
      confirmDisabled={!(Number(salary) > 0) || !startDate || isSaving}
      onConfirm={handleConfirm}
    >
      <div className="space-y-2">
        {company.fee_type === "retained" ? (
          <p className="rounded-md bg-muted p-2 text-sm">
            {company.retainer_amount != null
              ? t("retained_note", {
                  amount: formatMoney(company.retainer_amount),
                })
              : t("retained_note_no_amount")}
          </p>
        ) : null}
        <Label htmlFor="placement-salary">{t("placement_salary")}</Label>
        <Input
          id="placement-salary"
          type="number"
          min={0}
          value={salary}
          onChange={(event) => {
            setSalary(event.target.value);
            setAmountText("");
          }}
        />
        <Label htmlFor="placement-start-date">
          {t("placement_start_date")}
        </Label>
        <Input
          id="placement-start-date"
          type="date"
          value={startDate}
          onChange={(event) => setStartDate(event.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-2">
            <Label htmlFor="placement-fee-percent">{t("fee_percent")}</Label>
            <Input
              id="placement-fee-percent"
              type="number"
              min={0}
              step="any"
              value={percentText !== "" ? percentText : terms.feePercent}
              onChange={(event) => {
                setPercentText(event.target.value);
                setAmountText("");
              }}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="placement-fee-amount">{t("fee_amount")}</Label>
            <Input
              id="placement-fee-amount"
              type="number"
              min={0}
              value={amountText !== "" ? amountText : terms.feeAmount}
              onChange={(event) => setAmountText(event.target.value)}
            />
          </div>
        </div>
        <div className="text-sm">
          {t("guarantee_end")}:{" "}
          <span data-testid="guarantee-end">
            {terms.guaranteeEndDate ?? "—"}
          </span>
        </div>
        <Label htmlFor="placement-recruiter">{t("credited_recruiter")}</Label>
        <select
          id="placement-recruiter"
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          value={salesId}
          onChange={(event) => setSalesId(event.target.value)}
        >
          <option value="" />
          {sales.map((sale) => (
            <option key={sale.id} value={String(sale.id)}>
              {salesName(sale)}
            </option>
          ))}
        </select>
      </div>
    </StageDialogFrame>
  );
};

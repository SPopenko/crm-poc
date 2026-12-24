import { useMemo, useState } from "react";
import {
  useDataProvider,
  useGetIdentity,
  useGetList,
  useGetOne,
  useLocaleState,
  useNotify,
  useTranslate,
} from "ra-core";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { getDocumentTypeLabel } from "../../contacts/candidateFields";
import { toLocalIsoDate } from "../../contacts/candidateProfile";
import { closeVacancy } from "../../jobs/closeVacancy";
import {
  buildLetterValues,
  findMissingRequiredFields,
  formatLetterNumber,
  nextLetterSequence,
  renderLetterBody,
} from "../../letters/letterTemplate";
import { isClosedKind } from "../../pipelines/stageKinds";
import type { CrmDataProvider } from "../../providers/types";
import { useConfigurationContext } from "../../root/ConfigurationContext";
import { VACANCY_FILLED_CLOSURE_REASON } from "../../root/defaultConfiguration";
import type {
  Company,
  Contact,
  Interview,
  JobSummary,
  RecommendationLetter,
  ApplicationSummary,
} from "../../types";
import { DECLINE_REASON_BY_STATUS } from "../../jobs/closeVacancy";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { candidateName } from "./candidateName";
import { StageDialogFrame } from "./StageDialogFrame";
import type { StageDialogProps } from "./types";

const today = () => toLocalIsoDate(new Date());

/**
 * Recommend (D12, D21): decision date, comment and the letter generated from
 * the Settings template. Confirming issues the letter, moves the candidate to
 * Recommended and, when asked, closes the vacancy as Filled through the shared
 * closeVacancy (declining the other active candidates). No Skip.
 */
export const RecommendDialog = ({
  application,
  toStage,
  onConfirm,
  onCancel,
}: StageDialogProps) => {
  const t = useApplicationTranslate();
  const translate = useTranslate();
  const notify = useNotify();
  const [locale] = useLocaleState();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const { data: identity } = useGetIdentity();
  const { letterTemplate, rejectionReasons } = useConfigurationContext();
  const { data: contact } = useGetOne<Contact>("contacts", {
    id: application.contact_id,
  });
  const { data: job } = useGetOne<JobSummary>("jobs_summary", {
    id: application.job_id,
  });
  const { data: company } = useGetOne<Company>(
    "companies",
    { id: job?.company_id as number },
    { enabled: job?.company_id != null },
  );
  const { data: fullApplication } = useGetOne<ApplicationSummary>(
    "applications_summary",
    { id: application.id },
  );
  const { data: interviews = [] } = useGetList<Interview>("interviews", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 50 },
    sort: { field: "scheduled_at", order: "ASC" },
  });
  const { data: letters = [], refetch: refetchLetters } =
    useGetList<RecommendationLetter>("recommendation_letters", {
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "issued_at", order: "DESC" },
    });

  const [decisionDate, setDecisionDate] = useState(today);
  const [comment, setComment] = useState("");
  const [numberOverride, setNumberOverride] = useState<string | null>(null);
  const [markFilledChoice, setMarkFilledChoice] = useState<boolean | null>(
    null,
  );
  const [declineRest, setDeclineRest] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const year = new Date(decisionDate || Date.now()).getFullYear();
  const generatedNumber = formatLetterNumber(
    letterTemplate.numberFormat,
    year,
    nextLetterSequence(
      letters.map((letter) => letter.letter_number),
      letterTemplate.numberFormat,
      year,
    ),
  );
  const letterNumber = numberOverride ?? generatedNumber;

  const isActiveNow =
    fullApplication?.stage_kind != null &&
    !isClosedKind(fullApplication.stage_kind);
  const openings = job?.openings ?? 1;
  const filled = (job?.placed_count ?? 0) + (isActiveNow ? 1 : 0);
  const isFull = filled >= openings;
  const canClose = job?.status === "active";
  const markFilled = canClose && (markFilledChoice ?? isFull);
  const othersCount = Math.max(
    0,
    (job?.active_count ?? 0) - (isActiveNow ? 1 : 0),
  );

  const values = useMemo(
    () =>
      contact && job
        ? buildLetterValues({
            contact,
            job,
            company,
            application: { created_at: fullApplication?.created_at },
            interviews,
            decisionDate,
            comment,
            recruiterName: identity?.fullName ?? "",
            documentTypeLabel: getDocumentTypeLabel(
              contact.document_type,
              translate,
            ),
            locale,
          })
        : null,
    [
      contact,
      job,
      company,
      fullApplication?.created_at,
      interviews,
      decisionDate,
      comment,
      identity?.fullName,
      locale,
      translate,
    ],
  );
  const missing = values
    ? findMissingRequiredFields(letterTemplate.body, values)
    : [];
  const isReady = values != null && missing.length === 0;
  const declineReasonLabel =
    rejectionReasons.find(
      (reason) => reason.value === DECLINE_REASON_BY_STATUS.filled,
    )?.label ?? DECLINE_REASON_BY_STATUS.filled;

  const handleConfirm = async () => {
    if (!values || !job || !isReady) return;
    setIsSaving(true);
    let letterId: RecommendationLetter["id"] | null = null;
    try {
      const { data: letter } = await dataProvider.create<RecommendationLetter>(
        "recommendation_letters",
        {
          data: {
            application_id: application.id,
            contact_id: application.contact_id,
            job_id: application.job_id,
            letter_number: letterNumber,
            issued_at: new Date().toISOString(),
            decision_date: decisionDate,
            comment: comment.trim() || null,
            body: renderLetterBody(letterTemplate.body, values),
            unit_name: company?.name ?? null,
            signed_by:
              letterTemplate.signer?.trim() || job.decision_maker_name || null,
            prepared_by: identity?.fullName ?? null,
            issued_by: identity?.id ?? null,
          },
        },
      );
      letterId = letter.id;
      await dataProvider.moveApplication({
        applicationId: application.id,
        toStageId: toStage.id,
      });
    } catch (error: unknown) {
      if (letterId != null) {
        // the candidate did not move: do not leave an issued letter behind
        await dataProvider
          .delete("recommendation_letters", { id: letterId })
          .catch(() => undefined);
      }
      const message = error instanceof Error ? error.message : "";
      // someone else issued this number meanwhile: offer the next free one
      if (message.includes("recommendation_letters_letter_number_key")) {
        setNumberOverride(null);
        await refetchLetters();
        notify(t("letter_number_taken"), { type: "warning" });
      } else {
        notify(message || "ra.notification.http_error", { type: "error" });
      }
      setIsSaving(false);
      return;
    }
    if (markFilled) {
      try {
        await closeVacancy(dataProvider, {
          jobId: job.id,
          status: "filled",
          closureReason: VACANCY_FILLED_CLOSURE_REASON,
          declineRest: declineRest && othersCount > 0,
        });
      } catch (error: unknown) {
        notify(
          error instanceof Error ? error.message : "ra.notification.http_error",
          { type: "error" },
        );
      }
    }
    notify(
      t("recommended_done", {
        name: candidateName(application),
        number: letterNumber,
      }),
      { type: "success" },
    );
    onConfirm({ moved: true });
  };

  return (
    <StageDialogFrame
      title={t("recommend_title", { name: candidateName(application) })}
      description={t("recommend_body")}
      skippable={false}
      onSkip={onCancel}
      onCancel={onCancel}
      confirmLabel={t("confirm_recommend")}
      confirmDisabled={!isReady || !letterNumber.trim() || isSaving}
      onConfirm={handleConfirm}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="recommend-date">{t("decision_date")}</Label>
            <Input
              id="recommend-date"
              type="date"
              required
              value={decisionDate}
              onChange={(event) => setDecisionDate(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="recommend-number">{t("letter_number")}</Label>
            <Input
              id="recommend-number"
              value={letterNumber}
              onChange={(event) => setNumberOverride(event.target.value)}
            />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="recommend-comment">{t("decision_comment")}</Label>
          <Textarea
            id="recommend-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </div>
        {missing.length > 0 ? (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 p-2 text-sm text-destructive"
          >
            {t("letter_missing", { fields: missing.join(", ") })}
          </p>
        ) : (
          <p className="rounded-md bg-muted p-2 text-sm text-muted-foreground">
            {t("letter_attached_note", { number: letterNumber })}
          </p>
        )}
        <div className="rounded-md border p-3">
          <div className="flex items-start gap-3">
            <Checkbox
              id="recommend-mark-filled"
              checked={markFilled}
              disabled={!canClose}
              onCheckedChange={(checked) =>
                setMarkFilledChoice(checked === true)
              }
            />
            <label htmlFor="recommend-mark-filled" className="flex-1 text-sm">
              <span className="block">{t("mark_filled")}</span>
              <span className="block text-xs text-muted-foreground">
                {t("mark_filled_help", { filled, openings })}
              </span>
            </label>
          </div>
          {markFilled && othersCount > 0 ? (
            <div className="mt-3 flex items-start gap-3 pl-7">
              <Checkbox
                id="recommend-decline-rest"
                checked={declineRest}
                onCheckedChange={(checked) => setDeclineRest(checked === true)}
              />
              <label
                htmlFor="recommend-decline-rest"
                className="flex-1 text-sm"
              >
                <span className="block">
                  {t("decline_rest", { smart_count: othersCount })}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {t("decline_rest_help", { reason: declineReasonLabel })}
                </span>
              </label>
            </div>
          ) : null}
        </div>
      </div>
    </StageDialogFrame>
  );
};

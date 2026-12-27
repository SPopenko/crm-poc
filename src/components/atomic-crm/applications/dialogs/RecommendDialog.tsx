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
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getDocumentTypeLabel } from "../../candidates/candidateFields";
import { toLocalIsoDate } from "../../candidates/candidateProfile";
import {
  buildLetterValues,
  findMissingRequiredFields,
  hasInterviewWithoutResult,
  letterFieldKey,
  letterYear,
  renderLetterBody,
} from "../../letters/letterTemplate";
import { isClosedKind } from "../../pipelines/stageKinds";
import type { CrmDataProvider } from "../../providers/types";
import { useConfigurationContext } from "../../root/ConfigurationContext";
import { VACANCY_FILLED_CLOSURE_REASON } from "../../root/defaultConfiguration";
import type {
  Unit,
  Candidate,
  Interview,
  VacancySummary,
  ApplicationSummary,
} from "../../types";
import { DECLINE_REASON_BY_STATUS } from "../../vacancies/closeVacancy";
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
  isBusy,
  onConfirm,
  onCancel,
}: StageDialogProps) => {
  const t = useApplicationTranslate();
  const translate = useTranslate();
  const notify = useNotify();
  const [locale] = useLocaleState();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const queryClient = useQueryClient();
  const { data: identity } = useGetIdentity();
  const { letterTemplate, rejectionReasons } = useConfigurationContext();
  const { data: candidate } = useGetOne<Candidate>("candidates", {
    id: application.candidate_id,
  });
  const { data: vacancy } = useGetOne<VacancySummary>("vacancies_summary", {
    id: application.vacancy_id,
  });
  const { data: unit } = useGetOne<Unit>(
    "units",
    { id: vacancy?.unit_id as number },
    { enabled: vacancy?.unit_id != null },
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
  const [decisionDate, setDecisionDate] = useState(today);
  const [comment, setComment] = useState("");
  const [numberOverride, setNumberOverride] = useState<string | null>(null);
  const [markFilledChoice, setMarkFilledChoice] = useState<boolean | null>(
    null,
  );
  const [declineRest, setDeclineRest] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const year = letterYear(decisionDate || today());
  // a preview: the database hands out the number when the letter is saved
  const { data: nextNumber = "" } = useQuery({
    queryKey: [
      "recommendation_letters",
      "nextNumber",
      letterTemplate.numberFormat,
      year,
    ],
    queryFn: () =>
      dataProvider.nextLetterNumber({
        numberFormat: letterTemplate.numberFormat,
        year,
      }),
  });
  const letterNumber = numberOverride ?? nextNumber;

  const isActiveNow =
    fullApplication?.stage_kind != null &&
    !isClosedKind(fullApplication.stage_kind);
  const openings = vacancy?.openings ?? 1;
  const filled = (vacancy?.placed_count ?? 0) + (isActiveNow ? 1 : 0);
  const isFull = filled >= openings;
  const canClose = vacancy?.status === "active";
  const markFilled = canClose && (markFilledChoice ?? isFull);
  const othersCount = Math.max(
    0,
    (vacancy?.active_count ?? 0) - (isActiveNow ? 1 : 0),
  );

  const values = useMemo(
    () =>
      candidate && vacancy
        ? buildLetterValues({
            candidate,
            vacancy,
            unit,
            application: { created_at: fullApplication?.created_at },
            interviews,
            decisionDate,
            comment,
            recruiterName: identity?.fullName ?? "",
            documentTypeLabel: getDocumentTypeLabel(
              candidate.document_type,
              translate,
            ),
            locale,
          })
        : null,
    [
      candidate,
      vacancy,
      unit,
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
    if (!values || !vacancy || !isReady) return;
    setIsSaving(true);
    let issuedNumber: string;
    try {
      // the letter, the move and the close are saved together or not at all
      const { letter } = await dataProvider.issueRecommendationLetter({
        applicationId: application.id,
        toStageId: toStage.id,
        decisionDate,
        comment: comment.trim() || null,
        body: renderLetterBody(letterTemplate.body, values),
        unitName: unit?.name ?? null,
        signedBy:
          letterTemplate.signer?.trim() || vacancy.decision_maker_name || null,
        letterNumber: numberOverride,
        numberFormat: letterTemplate.numberFormat,
        closeVacancy: markFilled
          ? {
              declineRest: declineRest && othersCount > 0,
              closureReason: VACANCY_FILLED_CLOSURE_REASON,
              rejectionReason: DECLINE_REASON_BY_STATUS.filled,
            }
          : undefined,
      });
      issuedNumber = letter.letter_number;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "";
      // someone else has this number: offer the next free one
      if (message.includes("recommendation_letters_letter_number_key")) {
        setNumberOverride(null);
        await queryClient.invalidateQueries({
          queryKey: ["recommendation_letters"],
        });
        notify(t("letter_number_taken"), { type: "warning" });
      } else {
        notify(message || "ra.notification.http_error", { type: "error" });
      }
      setIsSaving(false);
      return;
    }
    notify(
      t("recommended_done", {
        name: candidateName(application),
        number: issuedNumber,
      }),
      { type: "success" },
    );
    onConfirm({ moved: true, vacancyClosed: markFilled });
  };

  return (
    <StageDialogFrame
      title={t("recommend_title", { name: candidateName(application) })}
      description={t("recommend_body")}
      skippable={false}
      onSkip={onCancel}
      onCancel={onCancel}
      confirmLabel={t("confirm_recommend")}
      isBusy={isSaving || isBusy}
      confirmDisabled={!isReady || !decisionDate || !letterNumber.trim()}
      onConfirm={handleConfirm}
    >
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="recommend-date">
              {t("decision_date")}
              <span aria-hidden="true"> *</span>
            </Label>
            <Input
              id="recommend-date"
              type="date"
              required
              aria-invalid={!decisionDate}
              value={decisionDate}
              onChange={(event) => setDecisionDate(event.target.value)}
            />
            {decisionDate ? null : (
              <p role="alert" className="text-sm text-destructive">
                {translate("ra.validation.required")}
              </p>
            )}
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
            {t("letter_missing", {
              fields: missing
                .map((field) =>
                  translate(letterFieldKey(field.key), { _: field.label }),
                )
                .join(", "),
            })}
          </p>
        ) : (
          <p className="rounded-md bg-muted p-2 text-sm text-muted-foreground">
            {t("letter_attached_note", { number: letterNumber })}
          </p>
        )}
        {letterTemplate.body.includes("[interview.date]") &&
        hasInterviewWithoutResult(interviews, decisionDate) ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t("letter_interview_without_result")}
          </p>
        ) : null}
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
                {t("mark_filled_help", {
                  filled,
                  openings,
                  smart_count: openings,
                })}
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

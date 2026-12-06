import { useState } from "react";
import { useDataProvider, useNotify } from "ra-core";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import type { Interview, InterviewOutcome, InterviewStatus } from "../../types";
import { useApplicationTranslate } from "../useApplicationTranslate";
import { StageDialogFrame } from "./StageDialogFrame";

const OUTCOME_STATUSES: InterviewStatus[] = [
  "completed",
  "no_show",
  "cancelled",
];
const OUTCOMES: InterviewOutcome[] = ["advance", "hold", "reject"];
const RATINGS = [1, 2, 3, 4, 5];

/**
 * "Log outcome" of an interview (flows.md §3): status, outcome, rating 1-5 and
 * feedback. `onSaved` receives the updated interview so the caller can act on
 * the outcome (advance offers the next stage, reject opens the rejection modal).
 */
export const LogOutcomeDialog = ({
  interview,
  candidateName,
  onClose,
  onSaved,
}: {
  interview: Interview;
  candidateName: string;
  onClose: () => void;
  onSaved: (interview: Interview) => void;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider();
  const [status, setStatus] = useState<InterviewStatus>(
    interview.status === "scheduled" ? "completed" : interview.status,
  );
  const [outcome, setOutcome] = useState<InterviewOutcome | "">(
    interview.outcome ?? "",
  );
  const [rating, setRating] = useState<number | null>(interview.rating ?? null);
  const [feedback, setFeedback] = useState(interview.feedback ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const isCompleted = status === "completed";

  const handleConfirm = async () => {
    setIsSaving(true);
    try {
      const { data } = await dataProvider.update<Interview>("interviews", {
        id: interview.id,
        data: {
          status,
          outcome: isCompleted && outcome ? outcome : null,
          rating: isCompleted ? rating : null,
          feedback: feedback.trim() || null,
        },
        previousData: interview,
      });
      notify(t("outcome_saved"), { type: "success" });
      onSaved({ ...interview, ...data });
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
      title={t("log_outcome_title", { name: candidateName })}
      skippable={false}
      onSkip={onClose}
      onCancel={onClose}
      confirmLabel={t("log_outcome")}
      confirmDisabled={isSaving}
      onConfirm={handleConfirm}
    >
      <div className="space-y-3">
        <div className="space-y-1">
          <Label htmlFor="interview-status">{t("status")}</Label>
          <select
            id="interview-status"
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as InterviewStatus)
            }
          >
            {OUTCOME_STATUSES.map((value) => (
              <option key={value} value={value}>
                {t(`status_${value}`)}
              </option>
            ))}
          </select>
        </div>
        {isCompleted ? (
          <>
            <div className="space-y-1">
              <Label htmlFor="interview-outcome">{t("outcome")}</Label>
              <select
                id="interview-outcome"
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                value={outcome}
                onChange={(event) =>
                  setOutcome(event.target.value as InterviewOutcome | "")
                }
              >
                <option value="" />
                {OUTCOMES.map((value) => (
                  <option key={value} value={value}>
                    {t(`outcome_${value}`)}
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium">{t("rating")}</legend>
              <div className="flex gap-1">
                {RATINGS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={t("rating_label", { smart_count: value })}
                    aria-pressed={rating === value}
                    className={`text-xl leading-none ${
                      rating != null && value <= rating
                        ? "text-amber-500"
                        : "text-muted-foreground"
                    }`}
                    onClick={() => setRating(rating === value ? null : value)}
                  >
                    ★
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        ) : null}
        <div className="space-y-1">
          <Label htmlFor="interview-feedback">{t("feedback")}</Label>
          <Textarea
            id="interview-feedback"
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
          />
        </div>
      </div>
    </StageDialogFrame>
  );
};

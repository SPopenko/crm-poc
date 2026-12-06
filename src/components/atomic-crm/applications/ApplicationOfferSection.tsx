import { useState } from "react";
import {
  useDataProvider,
  useGetList,
  useNotify,
  useRefresh,
  useUpdate,
} from "ra-core";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { CrmDataProvider } from "../providers/types";
import type {
  ApplicationSummary,
  Offer,
  OfferStatus,
  PipelineStage,
} from "../types";
import { candidateName } from "./dialogs/candidateName";
import { OfferFormDialog } from "./dialogs/OfferFormDialog";
import { OFFER_STATUSES } from "./dialogs/offerStatuses";
import { StageDialogFrame } from "./dialogs/StageDialogFrame";
import { useApplicationTranslate } from "./useApplicationTranslate";
import { useStageMove } from "./useStageMove";

const WITHDREW_REASON = "withdrew";
const today = () => new Date().toISOString().slice(0, 10);

type Followup = { kind: "accepted" | "declined"; stage: PipelineStage };

/**
 * Offers of the application (flows.md §4): newest first, status editable.
 * Accepting an offer proposes the Placement dialog, declining proposes
 * rejecting the candidate as "Withdrew".
 */
export const ApplicationOfferSection = ({
  application,
  stages = [],
}: {
  application: ApplicationSummary;
  stages?: PipelineStage[];
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const refresh = useRefresh();
  const dataProvider = useDataProvider<CrmDataProvider>();
  const { requestMove, dialog: moveDialog } = useStageMove();
  const [update] = useUpdate();
  const [isCreating, setIsCreating] = useState(false);
  const [followup, setFollowup] = useState<Followup | null>(null);
  const { data: offers } = useGetList<Offer>("offers", {
    filter: { application_id: application.id },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "created_at", order: "DESC" },
  });

  const handleStatus = (offer: Offer, status: OfferStatus) =>
    update(
      "offers",
      {
        id: offer.id,
        data: {
          status,
          extended_at:
            status === "extended" ? (offer.extended_at ?? today()) : undefined,
          responded_at:
            status === "accepted" ||
            status === "declined" ||
            status === "withdrawn"
              ? today()
              : null,
        },
        previousData: offer,
      },
      {
        onSuccess: () => {
          notify(t("offer_updated"), { type: "success" });
          refresh();
          const kind =
            status === "accepted"
              ? "placed"
              : status === "declined"
                ? "rejected"
                : null;
          const stage = stages.find((item) => item.kind === kind);
          if (
            stage &&
            application.stage_kind !== kind &&
            (status === "accepted" || status === "declined")
          ) {
            setFollowup({ kind: status, stage });
          }
        },
        onError: (error: unknown) =>
          notify(
            error instanceof Error
              ? error.message
              : "ra.notification.http_error",
            { type: "error" },
          ),
      },
    );

  const handleFollowup = async () => {
    if (!followup) return;
    const { kind, stage } = followup;
    setFollowup(null);
    if (kind === "accepted") {
      await requestMove({ application, toStage: stage });
      return;
    }
    try {
      await dataProvider.moveApplication({
        applicationId: application.id,
        toStageId: stage.id,
        rejectionReason: WITHDREW_REASON,
      });
      refresh();
    } catch (error: unknown) {
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    }
  };

  return (
    <section className="space-y-2" aria-label={t("offers")}>
      <div className="flex items-center justify-between">
        <h3 className="text-muted-foreground">{t("offers")}</h3>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setIsCreating(true)}
        >
          <Plus className="h-4 w-4" />
          {t("new_offer")}
        </Button>
      </div>
      {offers && offers.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("no_offers")}</p>
      ) : null}
      <ul className="space-y-2">
        {(offers ?? []).map((offer) => (
          <li key={offer.id} className="space-y-1 rounded-md border p-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">
                {new Intl.NumberFormat(undefined, {
                  maximumFractionDigits: 0,
                }).format(offer.salary)}
              </span>
              <select
                aria-label={t("offer_status")}
                className="rounded-md border bg-background px-2 py-1 text-xs"
                value={offer.status}
                onChange={(event) =>
                  handleStatus(offer, event.target.value as OfferStatus)
                }
              >
                {OFFER_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {t(`offer_status_${value}`)}
                  </option>
                ))}
              </select>
            </div>
            {offer.start_date ? (
              <div className="text-xs text-muted-foreground">
                {t("offer_start_date")}: {offer.start_date}
              </div>
            ) : null}
            {offer.notes ? <div className="text-xs">{offer.notes}</div> : null}
          </li>
        ))}
      </ul>
      {isCreating ? (
        <OfferFormDialog
          application={application}
          skippable={false}
          onSkip={() => undefined}
          onCancel={() => setIsCreating(false)}
          onSaved={() => {
            setIsCreating(false);
            refresh();
          }}
        />
      ) : null}
      {followup ? (
        <StageDialogFrame
          title={t(
            followup.kind === "accepted"
              ? "offer_accepted_title"
              : "offer_declined_title",
          )}
          description={t(
            followup.kind === "accepted"
              ? "offer_accepted_body"
              : "offer_declined_body",
            { name: candidateName(application) },
          )}
          skippable={false}
          onSkip={() => undefined}
          onCancel={() => setFollowup(null)}
          confirmLabel={t(followup.kind === "accepted" ? "place" : "reject")}
          onConfirm={handleFollowup}
        />
      ) : null}
      {moveDialog}
    </section>
  );
};

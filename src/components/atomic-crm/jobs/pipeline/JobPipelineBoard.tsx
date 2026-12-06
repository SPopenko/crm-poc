import { useEffect, useMemo, useState } from "react";
import { DragDropContext, type OnDragEndResponder } from "@hello-pangea/dnd";
import type { Identifier } from "ra-core";
import {
  useGetList,
  useGetMany,
  useNotify,
  useRecordContext,
  useTranslate,
} from "ra-core";
import { useSearchParams } from "react-router";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";

import { useStageMove } from "../../applications/useStageMove";
import type {
  ApplicationSummary,
  Contact,
  JobSummary,
  Offer,
  PipelineStage,
} from "../../types";
import { AddCandidatesButton } from "./AddCandidatesButton";
import {
  buildBoardColumns,
  groupCardsByStage,
  matchesBoardFilter,
  moveCardLocally,
  type CardsByStage,
} from "./boardColumns";
import { CollapsedColumn, PipelineColumn } from "./PipelineColumn";
import { usePersistColumnOrder } from "./usePersistColumnOrder";

/** Offers whose salary the card shows in an offer stage (latest wins) */
const LIVE_OFFER_STATUSES = new Set(["draft", "extended", "accepted"]);

/**
 * The job's pipeline board (E05): one column per stage of the job's pipeline,
 * drag and drop between and within columns through useStageMove (flows.md §2),
 * optimistic moves reverted when the stage dialog is cancelled.
 */
export const JobPipelineBoard = ({
  onOpenApplication,
}: {
  onOpenApplication: (applicationId: Identifier) => void;
}) => {
  const translate = useTranslate();
  const isMobile = useIsMobile();
  const job = useRecordContext<JobSummary>();
  const [, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [showRejected, setShowRejected] = useState(false);
  const [optimistic, setOptimistic] = useState<CardsByStage | null>(null);
  const { requestMove, dialog } = useStageMove();
  const persistColumnOrder = usePersistColumnOrder();
  const notify = useNotify();
  const savePositions = async (columns: ApplicationSummary[][]) => {
    try {
      await persistColumnOrder(columns);
    } catch (error: unknown) {
      setOptimistic(null);
      notify(
        error instanceof Error ? error.message : "ra.notification.http_error",
        { type: "error" },
      );
    }
    await refetch();
  };

  const { data: stages } = useGetList<PipelineStage>(
    "pipeline_stages",
    {
      filter: { pipeline_id: job?.pipeline_id },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "position", order: "ASC" },
    },
    { enabled: job != null },
  );
  const { data: applications, refetch } = useGetList<ApplicationSummary>(
    "applications_summary",
    {
      filter: { job_id: job?.id },
      pagination: { page: 1, perPage: 500 },
      sort: { field: "index", order: "ASC" },
    },
    { enabled: job != null },
  );
  const applicationIds = (applications ?? []).map((item) => item.id);
  const { data: offers } = useGetList<Offer>(
    "offers",
    {
      filter: { "application_id@in": `(${applicationIds.join(",")})` },
      pagination: { page: 1, perPage: 500 },
      sort: { field: "created_at", order: "ASC" },
    },
    {
      enabled: applications?.some((item) => item.stage_kind === "offer"),
    },
  );
  const { data: contacts } = useGetMany<Contact>(
    "contacts",
    { ids: (applications ?? []).map((item) => item.contact_id) },
    { enabled: query.trim() !== "" && (applications?.length ?? 0) > 0 },
  );

  // A fresh server answer replaces the optimistic order
  useEffect(() => {
    setOptimistic(null);
  }, [applications]);

  const serverCards = useMemo(
    () => groupCardsByStage(stages ?? [], applications ?? []),
    [stages, applications],
  );
  const cardsByStage = optimistic ?? serverCards;

  const offerSalaries = useMemo(
    () =>
      Object.fromEntries(
        (offers ?? [])
          .filter((offer) => LIVE_OFFER_STATUSES.has(offer.status))
          .map((offer) => [String(offer.application_id), offer.salary]),
      ),
    [offers],
  );
  const skillsByContact = useMemo(
    () =>
      Object.fromEntries(
        (contacts ?? []).map((contact) => [
          String(contact.id),
          contact.skills ?? [],
        ]),
      ),
    [contacts],
  );

  if (!job || !stages) return null;

  const columns = buildBoardColumns(stages, cardsByStage);
  const rejectedTotal =
    columns.find((column) => column.stage.kind === "rejected")?.cards.length ??
    0;
  const isFiltering = query.trim() !== "";
  const isDragDisabled = isFiltering || isMobile;

  const openApplication = (application: ApplicationSummary) => {
    setSearchParams(
      (params) => {
        params.set("application", String(application.id));
        return params;
      },
      { replace: true },
    );
    onOpenApplication(application.id);
  };

  const onDragEnd: OnDragEndResponder = async ({ source, destination }) => {
    if (!destination) return;
    if (
      source.droppableId === destination.droppableId &&
      source.index === destination.index
    ) {
      return;
    }
    const application = cardsByStage[source.droppableId]?.[source.index];
    const toStage = stages.find(
      (stage) => String(stage.id) === destination.droppableId,
    );
    if (!application || !toStage) return;
    const moved = moveCardLocally(
      cardsByStage,
      { stageId: source.droppableId, index: source.index },
      { stageId: destination.droppableId, index: destination.index },
    );
    setOptimistic(moved);

    if (source.droppableId === destination.droppableId) {
      await savePositions([moved[destination.droppableId]]);
      return;
    }
    const isMoved = await requestMove({
      application,
      toStage,
      index: destination.index,
    });
    if (!isMoved) {
      setOptimistic(null);
      return;
    }
    await savePositions([
      moved[source.droppableId],
      moved[destination.droppableId],
    ]);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={translate("crm.board.filter_placeholder", {
            _: "Filter cards by name or skill…",
          })}
          aria-label={translate("crm.board.filter_placeholder", {
            _: "Filter cards by name or skill…",
          })}
          className="h-8 w-64"
        />
        <div className="flex items-center gap-2">
          <Switch
            id="board-show-rejected"
            checked={showRejected}
            onCheckedChange={(checked) => setShowRejected(checked)}
          />
          <Label htmlFor="board-show-rejected" className="text-sm">
            {translate("crm.board.show_rejected", {
              smart_count: rejectedTotal,
              _: `Show rejected (${rejectedTotal})`,
            })}
          </Label>
        </div>
        <div className="ml-auto">
          <AddCandidatesButton
            jobId={job.id}
            existingContactIds={(applications ?? []).map(
              (item) => item.contact_id,
            )}
          />
        </div>
      </div>
      {applications?.length === 0 ? (
        <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">
          {translate("crm.board.empty", {
            _: "No candidates yet. Add candidates to start the pipeline.",
          })}
        </p>
      ) : null}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {columns.map(({ stage, cards }) => {
            if (stage.kind === "rejected" && !showRejected) {
              return (
                <CollapsedColumn
                  key={stage.id}
                  stage={stage}
                  total={cards.length}
                  onExpand={() => setShowRejected(true)}
                />
              );
            }
            return (
              <PipelineColumn
                key={stage.id}
                stage={stage}
                total={cards.length}
                cards={cards.filter((card) =>
                  matchesBoardFilter(
                    card,
                    query,
                    skillsByContact[String(card.contact_id)],
                  ),
                )}
                offerSalaries={offerSalaries}
                isDragDisabled={isDragDisabled}
                showStageSelect={isMobile}
                pipelineId={job.pipeline_id}
                onOpen={openApplication}
                onCollapse={
                  stage.kind === "rejected"
                    ? () => setShowRejected(false)
                    : undefined
                }
              />
            );
          })}
        </div>
      </DragDropContext>
      {dialog}
    </div>
  );
};

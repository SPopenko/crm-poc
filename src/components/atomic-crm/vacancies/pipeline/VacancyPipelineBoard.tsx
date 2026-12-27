import { useAllRecords } from "../../misc/useAllRecords";
import { isDeclinedKind } from "../../pipelines/stageKinds";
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
import { useIsMobile } from "@/hooks/use-mobile";

import { useVacancyPermissions } from "../useVacancyPermissions";
import { useStageMove } from "../../applications/useStageMove";
import type {
  ApplicationSummary,
  Candidate,
  VacancySummary,
  PipelineStage,
} from "../../types";
import {
  buildBoardColumns,
  groupCardsByStage,
  matchesBoardFilter,
  moveCardLocally,
  type CardsByStage,
} from "./boardColumns";
import { CollapsedColumn, PipelineColumn } from "./PipelineColumn";
import { usePersistColumnOrder } from "./usePersistColumnOrder";

/**
 * The vacancy's pipeline board (E05): one column per stage of the vacancy's pipeline,
 * drag and drop between and within columns through useStageMove (flows.md §2),
 * optimistic moves reverted when the stage dialog is cancelled.
 */
export const VacancyPipelineBoard = ({
  onOpenApplication,
}: {
  onOpenApplication: (applicationId: Identifier) => void;
}) => {
  const translate = useTranslate();
  const isMobile = useIsMobile();
  const vacancy = useRecordContext<VacancySummary>();
  const { canWork } = useVacancyPermissions(
    vacancy ?? { staff_id: null, status: "cancelled" },
  );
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
      filter: { pipeline_id: vacancy?.pipeline_id },
      pagination: { page: 1, perPage: 100 },
      sort: { field: "position", order: "ASC" },
    },
    { enabled: vacancy != null },
  );
  // every application: a column that is cut short hides candidates
  const { data: applications, refetch } = useAllRecords<ApplicationSummary>(
    "applications_summary",
    { vacancy_id: vacancy?.id },
    vacancy != null,
  );
  const { data: candidates } = useGetMany<Candidate>(
    "candidates",
    { ids: (applications ?? []).map((item) => item.candidate_id) },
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

  const skillsByCandidate = useMemo(
    () =>
      Object.fromEntries(
        (candidates ?? []).map((candidate) => [
          String(candidate.id),
          candidate.skills ?? [],
        ]),
      ),
    [candidates],
  );

  if (!vacancy || !stages) return null;

  const columns = buildBoardColumns(stages, cardsByStage);
  const isFiltering = query.trim() !== "";
  const isDragDisabled = isFiltering || isMobile || !canWork;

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
    const outcome = await requestMove({
      application,
      toStage,
      index: destination.index,
    });
    if (!outcome) {
      setOptimistic(null);
      return;
    }
    // the database refuses positions on a closed vacancy; the refresh after the
    // move brings its cards as they are now
    if (outcome.vacancyClosed) return;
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
          className="h-8 w-full sm:w-80"
        />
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
            if (isDeclinedKind(stage.kind) && !showRejected) {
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
                    skillsByCandidate[String(card.candidate_id)],
                  ),
                )}
                isDragDisabled={isDragDisabled}
                showStageSelect={isMobile && canWork}
                pipelineId={vacancy.pipeline_id}
                onOpen={openApplication}
                onCollapse={
                  isDeclinedKind(stage.kind)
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

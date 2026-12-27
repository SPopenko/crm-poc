import type { Identifier } from "ra-core";

import { sortStagesForBoard } from "../../pipelines/stageKinds";
import type { ApplicationSummary, PipelineStage } from "../../types";

/** A column of the vacancy board: one stage and its cards, in board order */
export interface BoardColumn {
  stage: PipelineStage;
  cards: ApplicationSummary[];
}

/** Cards of a column, keyed by stage id */
export type CardsByStage = Record<string, ApplicationSummary[]>;

const byIndexThenId = (a: ApplicationSummary, b: ApplicationSummary) =>
  (a.index ?? 0) - (b.index ?? 0) || String(a.id).localeCompare(String(b.id));

/**
 * Groups the vacancy's applications by stage: one entry per stage of the
 * pipeline (stage ids as keys), cards ordered by `index`. Applications whose
 * stage is not in the pipeline are left out.
 */
export const groupCardsByStage = (
  stages: PipelineStage[],
  applications: ApplicationSummary[],
): CardsByStage => {
  const grouped: CardsByStage = Object.fromEntries(
    stages.map((stage) => [String(stage.id), [] as ApplicationSummary[]]),
  );
  applications.forEach((application) => {
    grouped[String(application.stage_id)]?.push(application);
  });
  return Object.fromEntries(
    Object.entries(grouped).map(([stageId, cards]) => [
      stageId,
      [...cards].sort(byIndexThenId),
    ]),
  );
};

/** Board columns in pipeline order (position, rejected last) */
export const buildBoardColumns = (
  stages: PipelineStage[],
  cardsByStage: CardsByStage,
): BoardColumn[] =>
  sortStagesForBoard(stages).map((stage) => ({
    stage,
    cards: cardsByStage[String(stage.id)] ?? [],
  }));

/**
 * Whether a card matches the board filter: name, current title, location or
 * one of the candidate's skills contains the text (case-insensitive).
 */
export const matchesBoardFilter = (
  application: ApplicationSummary,
  query: string,
  skills: string[] = [],
): boolean => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [
    application.first_name,
    application.last_name,
    [application.first_name, application.last_name].filter(Boolean).join(" "),
    application.title,
    application.location,
    ...skills,
  ].some(
    (value) =>
      typeof value === "string" && value.toLowerCase().includes(needle),
  );
};

/** True when the card has been in its stage longer than the stage's SLA */
export const isOverSla = (
  daysInStage: number | null | undefined,
  slaDays: number | null | undefined,
): boolean => slaDays != null && slaDays > 0 && (daysInStage ?? 0) > slaDays;

/**
 * Moves a card locally (optimistic update before the server answers):
 * removes it from the source column and inserts it at the destination
 * position. Returns a new object, the input is untouched.
 */
export const moveCardLocally = (
  cardsByStage: CardsByStage,
  source: { stageId: string; index: number },
  destination: { stageId: string; index: number },
): CardsByStage => {
  const sourceCards = [...(cardsByStage[source.stageId] ?? [])];
  const [card] = sourceCards.splice(source.index, 1);
  if (!card) return cardsByStage;
  const movedCard: ApplicationSummary =
    source.stageId === destination.stageId
      ? card
      : { ...card, stage_id: destination.stageId as Identifier };
  const destinationCards =
    source.stageId === destination.stageId
      ? sourceCards
      : [...(cardsByStage[destination.stageId] ?? [])];
  destinationCards.splice(destination.index, 0, movedCard);
  return {
    ...cardsByStage,
    [source.stageId]: sourceCards,
    [destination.stageId]: destinationCards,
  };
};

/**
 * The index writes that make a column's stored order match its displayed
 * order: one entry per card whose `index` differs from its position.
 */
export const getIndexUpdates = (
  cards: Array<Pick<ApplicationSummary, "id" | "index">>,
): Array<{ id: Identifier; index: number }> =>
  cards.flatMap((card, position) =>
    card.index === position ? [] : [{ id: card.id, index: position }],
  );

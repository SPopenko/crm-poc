import type {
  ApplicationStageChange,
  CandidateNote,
  Interview,
  RecommendationLetter,
} from "../types";

export type TimelineEntry =
  | { kind: "note"; id: string; date: string; note: CandidateNote }
  | {
      kind: "stage";
      id: string;
      date: string;
      change: ApplicationStageChange;
    }
  | { kind: "interview"; id: string; date: string; interview: Interview }
  | { kind: "letter"; id: string; date: string; letter: RecommendationLetter };

/**
 * Notes, stage moves and interviews of one candidate, newest first.
 * Notes load page by page: while more pages exist, events older than the
 * oldest loaded note are held back so the order never skips a note.
 */
export const mergeTimeline = ({
  notes,
  changes,
  interviews,
  letters = [],
  hasMoreNotes,
}: {
  notes: CandidateNote[];
  changes: ApplicationStageChange[];
  interviews: Interview[];
  letters?: RecommendationLetter[];
  hasMoreNotes: boolean;
}): TimelineEntry[] => {
  const entries: TimelineEntry[] = [
    ...notes.map((note) => ({
      kind: "note" as const,
      id: `note-${note.id}`,
      date: note.date,
      note,
    })),
    ...changes.map((change) => ({
      kind: "stage" as const,
      id: `stage-${change.id}`,
      date: change.changed_at,
      change,
    })),
    ...interviews.map((interview) => ({
      kind: "interview" as const,
      id: `interview-${interview.id}`,
      date: interview.scheduled_at,
      interview,
    })),
    ...letters.map((letter) => ({
      kind: "letter" as const,
      id: `letter-${letter.id}`,
      date: letter.issued_at,
      letter,
    })),
  ];
  const oldestNote = notes.reduce<number | null>((oldest, note) => {
    const time = new Date(note.date).getTime();
    return oldest == null || time < oldest ? time : oldest;
  }, null);
  return entries
    .filter(
      (entry) =>
        entry.kind === "note" ||
        !hasMoreNotes ||
        oldestNote == null ||
        new Date(entry.date).getTime() >= oldestNote,
    )
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

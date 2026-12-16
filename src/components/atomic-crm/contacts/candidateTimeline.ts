import type { ApplicationStageChange, ContactNote, Interview } from "../types";

export type TimelineEntry =
  | { kind: "note"; id: string; date: string; note: ContactNote }
  | {
      kind: "stage";
      id: string;
      date: string;
      change: ApplicationStageChange;
    }
  | { kind: "interview"; id: string; date: string; interview: Interview };

/**
 * Notes, stage moves and interviews of one candidate, newest first.
 * Notes load page by page: while more pages exist, events older than the
 * oldest loaded note are held back so the order never skips a note.
 */
export const mergeTimeline = ({
  notes,
  changes,
  interviews,
  hasMoreNotes,
}: {
  notes: ContactNote[];
  changes: ApplicationStageChange[];
  interviews: Interview[];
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

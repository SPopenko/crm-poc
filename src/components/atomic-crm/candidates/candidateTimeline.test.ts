import { mergeTimeline } from "./candidateTimeline";
import type {
  ApplicationStageChange,
  CandidateNote,
  Interview,
} from "../types";

const note = (id: number, date: string): CandidateNote => ({
  id,
  candidate_id: 1,
  text: `note ${id}`,
  date,
  staff_id: 1,
  status: "not-looking",
});
const change = (id: number, changed_at: string): ApplicationStageChange => ({
  id,
  application_id: 1,
  to_stage_name: "Interview",
  changed_at,
});
const interview = (id: number, scheduled_at: string): Interview => ({
  id,
  application_id: 1,
  scheduled_at,
  duration_minutes: 60,
  format: "video",
  status: "scheduled",
});

describe("mergeTimeline", () => {
  it("orders notes, stage moves and interviews newest first", () => {
    const entries = mergeTimeline({
      notes: [note(1, "2026-12-01T10:00:00Z"), note(2, "2026-12-10T10:00:00Z")],
      changes: [change(1, "2026-12-05T10:00:00Z")],
      interviews: [interview(1, "2026-12-12T10:00:00Z")],
      hasMoreNotes: false,
    });

    expect(entries.map((entry) => entry.id)).toEqual([
      "interview-1",
      "note-2",
      "stage-1",
      "note-1",
    ]);
  });

  it("holds back events older than the oldest loaded note while more notes remain", () => {
    const entries = mergeTimeline({
      notes: [note(2, "2026-12-10T10:00:00Z")],
      changes: [
        change(1, "2026-12-05T10:00:00Z"),
        change(2, "2026-12-11T10:00:00Z"),
      ],
      interviews: [],
      hasMoreNotes: true,
    });

    expect(entries.map((entry) => entry.id)).toEqual(["stage-2", "note-2"]);
  });
});

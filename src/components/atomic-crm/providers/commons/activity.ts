import type { DataProvider, Identifier } from "ra-core";

import {
  UNIT_CREATED,
  CANDIDATE_CREATED,
  CANDIDATE_NOTE_CREATED,
} from "../../consts";
import type { Activity, Unit, Candidate, CandidateNote } from "../../types";

// FIXME: Requires 5 large queries to get the latest activities.
// Replace with a server-side view or a custom API endpoint.
export async function getActivityLog(
  dataProvider: DataProvider,
  unitId?: Identifier,
  staffId?: Identifier,
) {
  const unitFilter = {} as any;
  if (unitId) {
    unitFilter.id = unitId;
  } else if (staffId) {
    unitFilter["staff_id@in"] = `(${staffId})`;
  }

  const filter = {} as any;
  if (unitId) {
    filter.unit_id = unitId;
  } else if (staffId) {
    filter["staff_id@in"] = `(${staffId})`;
  }

  const [newUnits, newCandidatesAndNotes] = await Promise.all([
    getNewUnits(dataProvider, unitFilter),
    getNewCandidatesAndNotes(dataProvider, filter),
  ]);
  return (
    [...newUnits, ...newCandidatesAndNotes]
      // sort by date desc
      .sort(
        (a, b) =>
          (a.date || new Date(0).toISOString()).localeCompare(
            b.date || new Date(0).toISOString(),
          ) * -1,
      )
      // limit to 250 activities
      .slice(0, 250)
  );
}

const getNewUnits = async (
  dataProvider: DataProvider,
  filter: any,
): Promise<Activity[]> => {
  const { data: units } = await dataProvider.getList<Unit>("units", {
    filter,
    pagination: { page: 1, perPage: 250 },
    sort: { field: "created_at", order: "DESC" },
  });
  return units
    .filter((unit: Unit) => unit.staff_id != null)
    .map((unit) => ({
      id: `unit.${unit.id}.created`,
      type: UNIT_CREATED,
      unit_id: unit.id,
      unit,
      staff_id: unit.staff_id!,
      date: unit.created_at,
    }));
};

async function getNewCandidatesAndNotes(
  dataProvider: DataProvider,
  filter: any,
): Promise<Activity[]> {
  const { data: candidates } = await dataProvider.getList<Candidate>(
    "candidates",
    {
      filter,
      pagination: { page: 1, perPage: 250 },
      sort: { field: "first_seen", order: "DESC" },
    },
  );

  const recentCandidateNotesFilter = {} as any;
  if (filter.staff_id) {
    recentCandidateNotesFilter.staff_id = filter.staff_id;
  }
  if (filter.unit_id) {
    // No unit_id field in candidateNote, filtering by related candidates instead.
    // This filter is only valid if a unit has less than 250 candidate.
    const candidateIds = candidates.map((candidate) => candidate.id).join(",");
    recentCandidateNotesFilter["candidate_id@in"] = `(${candidateIds})`;
  }

  const { data: candidateNotes } = await dataProvider.getList<CandidateNote>(
    "candidate_notes",
    {
      filter: recentCandidateNotesFilter,
      pagination: { page: 1, perPage: 250 },
      sort: { field: "date", order: "DESC" },
    },
  );

  const newCandidates = candidates
    .filter(
      (candidate): candidate is Candidate & { unit_id: Identifier } =>
        candidate.unit_id != null,
    )
    .map((candidate) => ({
      id: `candidate.${candidate.id}.created`,
      type: CANDIDATE_CREATED,
      unit_id: candidate.unit_id,
      staff_id: candidate.staff_id,
      candidate,
      date: candidate.first_seen,
    }));

  const newCandidateNotes = candidateNotes.map((candidateNote) => ({
    id: `candidateNote.${candidateNote.id}.created`,
    type: CANDIDATE_NOTE_CREATED,
    staff_id: candidateNote.staff_id,
    candidateNote,
    date: candidateNote.date,
  }));

  return [...newCandidates, ...newCandidateNotes];
}

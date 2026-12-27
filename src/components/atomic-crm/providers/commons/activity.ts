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
  const filter = {} as any;
  if (unitId) {
    unitFilter.id = unitId;
  } else if (staffId) {
    unitFilter["staff_id@in"] = `(${staffId})`;
    filter["staff_id@in"] = `(${staffId})`;
  }

  const [newUnits, newCandidatesAndNotes] = await Promise.all([
    getNewUnits(dataProvider, unitFilter),
    // candidates and notes belong to no unit, as in the activity_log view
    unitId ? [] : getNewCandidatesAndNotes(dataProvider, filter),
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
  const { data: candidateNotes } = await dataProvider.getList<CandidateNote>(
    "candidate_notes",
    {
      filter: recentCandidateNotesFilter,
      pagination: { page: 1, perPage: 250 },
      sort: { field: "date", order: "DESC" },
    },
  );

  const newCandidates = candidates.map((candidate) => ({
    id: `candidate.${candidate.id}.created`,
    type: CANDIDATE_CREATED,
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

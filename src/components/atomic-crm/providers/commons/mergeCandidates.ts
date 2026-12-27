import type { Identifier, DataProvider } from "ra-core";

import { mergeSubmission } from "../../../../../supabase/functions/_shared/mergeSubmission";
import type {
  Application,
  AuditLogEntry,
  CandidateIdAlias,
  Candidate,
  CandidateNote,
  PipelineStage,
  RecommendationLetter,
  Task,
} from "../../types";
import { isDeclinedKind, isRecommendedKind } from "../../pipelines/stageKinds";

/**
 * Merge one candidate (loser) into another candidate (winner).
 *
 * This function copies properties from the loser to the winner candidate,
 * transfers all associated data (tasks, notes, applications, letters) from the loser to the winner,
 * and deletes the loser candidate.
 */
export const mergeCandidates = async (
  loserId: Identifier,
  winnerId: Identifier,
  dataProvider: DataProvider,
  staffId?: Identifier,
) => {
  // Merging a record into itself would delete it
  if (String(loserId) === String(winnerId)) {
    throw new Error("Two different candidates are required");
  }

  // Fetch both candidates using dataProvider to get fresh data
  const { data: winnerCandidate } = await dataProvider.getOne<Candidate>(
    "candidates",
    { id: winnerId },
  );
  const { data: loserCandidate } = await dataProvider.getOne<Candidate>(
    "candidates",
    { id: loserId },
  );

  if (!winnerCandidate || !loserCandidate) {
    throw new Error("Could not fetch candidates");
  }

  // 1. Reassign all tasks from loser to winner
  const { data: loserTasks } = await dataProvider.getManyReference<Task>(
    "tasks",
    {
      target: "candidate_id",
      id: loserId,
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
      filter: {},
    },
  );

  const taskUpdates =
    loserTasks?.map((task) =>
      dataProvider.update("tasks", {
        id: task.id,
        data: { candidate_id: winnerId },
        previousData: task,
      }),
    ) || [];

  // 2. Reassign all notes from loser to winner
  const { data: loserNotes } =
    await dataProvider.getManyReference<CandidateNote>("candidate_notes", {
      target: "candidate_id",
      id: loserId,
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
      filter: {},
    });

  const noteUpdates =
    loserNotes?.map((note) =>
      dataProvider.update<CandidateNote>("candidate_notes", {
        id: note.id,
        data: { candidate_id: winnerId },
        previousData: note,
      }),
    ) || [];

  // 3. Move applications to the winner, skipping vacancies the winner is already in
  // (those of the loser are deleted with it)
  const { data: winnerApplications } = await dataProvider.getList<Application>(
    "applications",
    {
      filter: { candidate_id: winnerId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  const winnerVacancyIds = new Set(
    winnerApplications.map((application) => application.vacancy_id),
  );
  const { data: loserApplications } = await dataProvider.getList<Application>(
    "applications",
    {
      filter: { candidate_id: loserId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  // The kept application takes the stage of the duplicate that got further
  const { data: stages } = await dataProvider.getList<PipelineStage>(
    "pipeline_stages",
    {
      filter: {},
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  const rankOf = (application: Application) => {
    const stage = stages.find((item) => item.id === application.stage_id);
    if (!stage) return -Infinity;
    if (isDeclinedKind(stage.kind)) return -1;
    return isRecommendedKind(stage.kind)
      ? Number.MAX_SAFE_INTEGER
      : stage.position;
  };
  for (const duplicate of loserApplications) {
    const kept = winnerApplications.find(
      (application) => application.vacancy_id === duplicate.vacancy_id,
    );
    if (!kept) continue;
    const further = rankOf(duplicate) > rankOf(kept);
    const submission = mergeSubmission(kept, duplicate);
    if (!further && !submission) continue;
    await dataProvider.update<Application>("applications", {
      id: kept.id,
      data: {
        ...(further && {
          stage_id: duplicate.stage_id,
          stage_entered_at: duplicate.stage_entered_at,
          rejection_reason: duplicate.rejection_reason ?? null,
          rejected_at: duplicate.rejected_at ?? null,
        }),
        ...submission,
      },
      previousData: kept,
    });
  }

  const applicationUpdates = loserApplications.map((application) =>
    winnerVacancyIds.has(application.vacancy_id)
      ? // FakeRest has no cascade: drop the duplicate the database would delete
        dataProvider.delete<Application>("applications", {
          id: application.id,
          previousData: application,
        })
      : dataProvider.update<Application>("applications", {
          id: application.id,
          data: { candidate_id: winnerId },
          previousData: application,
        }),
  );
  // History, interviews and tasks of a dropped duplicate application move to
  // the winner's application for the same vacancy (notes follow in step 2)
  const movedRecordUpdates = [];
  for (const duplicate of loserApplications) {
    const kept = winnerApplications.find(
      (application) => application.vacancy_id === duplicate.vacancy_id,
    );
    if (!kept) continue;
    for (const resource of [
      "application_stage_changes",
      "interviews",
      "tasks",
      "candidate_notes",
    ]) {
      const { data: records } = await dataProvider.getList(resource, {
        filter: { application_id: duplicate.id },
        pagination: { page: 1, perPage: 1000 },
        sort: { field: "id", order: "ASC" },
      });
      movedRecordUpdates.push(
        ...records.map((record) => ({
          resource,
          record,
          applicationId: kept.id,
        })),
      );
    }
  }
  // Issued letters outlive the merge: those of a dropped duplicate application
  // join the winner's application for the same vacancy
  const { data: loserLetters } =
    await dataProvider.getList<RecommendationLetter>("recommendation_letters", {
      filter: { candidate_id: loserId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    });
  const letterUpdates = loserLetters.map((letter) => {
    const kept = winnerApplications.find(
      (application) => application.vacancy_id === letter.vacancy_id,
    );
    return dataProvider.update<RecommendationLetter>("recommendation_letters", {
      id: letter.id,
      data: {
        candidate_id: winnerId,
        application_id: kept?.id ?? letter.application_id,
      },
      previousData: letter,
    });
  });

  // 4. Update winner candidate with loser data
  const mergedEmails = mergeObjectArraysUnique(
    winnerCandidate.email_jsonb || [],
    loserCandidate.email_jsonb || [],
    (email) => email.email,
  );

  const mergedPhones = mergeObjectArraysUnique(
    winnerCandidate.phone_jsonb || [],
    loserCandidate.phone_jsonb || [],
    (phone) => phone.number,
  );

  const winnerUpdate = dataProvider.update<Candidate>("candidates", {
    id: winnerId,
    data: {
      avatar:
        winnerCandidate.avatar && winnerCandidate.avatar.src
          ? winnerCandidate.avatar
          : loserCandidate.avatar,
      gender: winnerCandidate.gender ?? loserCandidate.gender,
      first_name: winnerCandidate.first_name ?? loserCandidate.first_name,
      last_name: winnerCandidate.last_name ?? loserCandidate.last_name,
      title: winnerCandidate.title ?? loserCandidate.title,
      unit_id: winnerCandidate.unit_id ?? loserCandidate.unit_id,
      email_jsonb: mergedEmails,
      phone_jsonb: mergedPhones,
      linkedin_url: winnerCandidate.linkedin_url || loserCandidate.linkedin_url,
      background: winnerCandidate.background ?? loserCandidate.background,
      first_seen: winnerCandidate.first_seen ?? loserCandidate.first_seen,
      last_seen:
        winnerCandidate.last_seen > loserCandidate.last_seen
          ? winnerCandidate.last_seen
          : loserCandidate.last_seen,
      staff_id: winnerCandidate.staff_id ?? loserCandidate.staff_id,
      tags: mergeArraysUnique(
        winnerCandidate.tags || [],
        loserCandidate.tags || [],
      ),
      // Candidate profile: same rules as the merge_candidates edge function
      status: winnerCandidate.status ?? loserCandidate.status,
      current_company:
        winnerCandidate.current_company ?? loserCandidate.current_company,
      location: winnerCandidate.location ?? loserCandidate.location,
      skills: mergeArraysUnique(
        winnerCandidate.skills || [],
        loserCandidate.skills || [],
      ),
      expected_salary:
        winnerCandidate.expected_salary ?? loserCandidate.expected_salary,
      available_from:
        winnerCandidate.available_from ?? loserCandidate.available_from,
      source: winnerCandidate.source ?? loserCandidate.source,
      consent_legal_basis:
        winnerCandidate.consent_legal_basis ??
        loserCandidate.consent_legal_basis,
      consent_date: winnerCandidate.consent_date ?? loserCandidate.consent_date,
      resume: winnerCandidate.resume ?? loserCandidate.resume,
      resume_text: winnerCandidate.resume_text ?? loserCandidate.resume_text,
      pronouns: winnerCandidate.pronouns ?? loserCandidate.pronouns,
      date_of_birth:
        winnerCandidate.date_of_birth ?? loserCandidate.date_of_birth,
      citizenship: winnerCandidate.citizenship ?? loserCandidate.citizenship,
      civilian_job: winnerCandidate.civilian_job ?? loserCandidate.civilian_job,
      city: winnerCandidate.city ?? loserCandidate.city,
      document_type:
        winnerCandidate.document_type ?? loserCandidate.document_type,
      document_number:
        winnerCandidate.document_number ?? loserCandidate.document_number,
      consent_source:
        winnerCandidate.consent_source ?? loserCandidate.consent_source,
      intake: winnerCandidate.intake ?? loserCandidate.intake,
    },
    previousData: winnerCandidate,
  });

  // Execute all updates
  await Promise.all([
    ...taskUpdates,
    ...noteUpdates,
    ...applicationUpdates,
    ...letterUpdates,
    winnerUpdate,
  ]);
  // After the updates above, so that neither write undoes the other
  for (const { resource, record, applicationId } of movedRecordUpdates) {
    await dataProvider.update(resource, {
      id: record.id,
      data: { application_id: applicationId },
      previousData: record,
    });
  }

  // 5. The loser's permanent ID stays as an alias that resolves to the winner
  const { data: loserAliases } = await dataProvider.getList<CandidateIdAlias>(
    "candidate_id_aliases",
    {
      filter: { candidate_id: loserId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  await Promise.all([
    ...loserAliases.map((alias) =>
      dataProvider.update("candidate_id_aliases", {
        id: alias.id,
        data: { candidate_id: winnerId },
        previousData: alias,
      }),
    ),
    ...(loserCandidate.candidate_code
      ? [
          dataProvider.create("candidate_id_aliases", {
            data: {
              alias_code: loserCandidate.candidate_code,
              candidate_id: winnerId,
            },
          }),
        ]
      : []),
    // and the merge is logged in the append-only audit log
    dataProvider.create<AuditLogEntry>("audit_log", {
      data: {
        entity: "candidate",
        entity_id: winnerId,
        action: "merge",
        field: "merged_candidate",
        old_value: loserCandidate.candidate_code ?? null,
        new_value: winnerCandidate.candidate_code ?? null,
        staff_id: staffId ?? null,
        created_at: new Date().toISOString(),
      },
    }),
  ]);

  // 6. Delete the loser candidate
  await dataProvider.delete<Candidate>("candidates", {
    id: loserId,
    previousData: loserCandidate,
  });
};

// Helper functions to merge arrays and remove duplicates

// For primitive arrays like tags
const mergeArraysUnique = <T>(arr1: T[], arr2: T[]): T[] => [
  ...new Set([...arr1, ...arr2]),
];

// For object arrays like emails and phones
function mergeObjectArraysUnique<T>(
  arr1: T[],
  arr2: T[],
  getKey: (item: T) => string,
): T[] {
  const map = new Map<string, T>();

  arr1.forEach((item) => {
    const key = getKey(item);
    if (key) map.set(key, item);
  });

  arr2.forEach((item) => {
    const key = getKey(item);
    if (key && !map.has(key)) {
      map.set(key, item);
    }
  });

  return Array.from(map.values());
}

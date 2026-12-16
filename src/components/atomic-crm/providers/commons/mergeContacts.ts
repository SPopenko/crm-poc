import type { Identifier, DataProvider } from "ra-core";

import type {
  Application,
  AuditLogEntry,
  CandidateIdAlias,
  Contact,
  ContactNote,
  Job,
  Placement,
  Task,
} from "../../types";

/**
 * Merge one contact (loser) into another contact (winner).
 *
 * This function copies properties from the loser to the winner contact,
 * transfers all associated data (tasks, notes, applications, placements) from the loser to the winner,
 * and deletes the loser contact.
 */
export const mergeContacts = async (
  loserId: Identifier,
  winnerId: Identifier,
  dataProvider: DataProvider,
  salesId?: Identifier,
) => {
  // Fetch both contacts using dataProvider to get fresh data
  const { data: winnerContact } = await dataProvider.getOne<Contact>(
    "contacts",
    { id: winnerId },
  );
  const { data: loserContact } = await dataProvider.getOne<Contact>(
    "contacts",
    { id: loserId },
  );

  if (!winnerContact || !loserContact) {
    throw new Error("Could not fetch contacts");
  }

  // 1. Reassign all tasks from loser to winner
  const { data: loserTasks } = await dataProvider.getManyReference<Task>(
    "tasks",
    {
      target: "contact_id",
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
        data: { contact_id: winnerId },
        previousData: task,
      }),
    ) || [];

  // 2. Reassign all notes from loser to winner
  const { data: loserNotes } = await dataProvider.getManyReference<ContactNote>(
    "contact_notes",
    {
      target: "contact_id",
      id: loserId,
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
      filter: {},
    },
  );

  const noteUpdates =
    loserNotes?.map((note) =>
      dataProvider.update<ContactNote>("contact_notes", {
        id: note.id,
        data: { contact_id: winnerId },
        previousData: note,
      }),
    ) || [];

  // 3. Move applications to the winner, skipping jobs the winner is already in
  // (those of the loser are deleted with it)
  const { data: winnerApplications } = await dataProvider.getList<Application>(
    "applications",
    {
      filter: { contact_id: winnerId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  const winnerJobIds = new Set(
    winnerApplications.map((application) => application.job_id),
  );
  const { data: loserApplications } = await dataProvider.getList<Application>(
    "applications",
    {
      filter: { contact_id: loserId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  const applicationUpdates = loserApplications.map((application) =>
    winnerJobIds.has(application.job_id)
      ? // FakeRest has no cascade: drop the duplicate the database would delete
        dataProvider.delete<Application>("applications", {
          id: application.id,
          previousData: application,
        })
      : dataProvider.update<Application>("applications", {
          id: application.id,
          data: { contact_id: winnerId },
          previousData: application,
        }),
  );
  const winnerApplicationIdByJob = new Map(
    winnerApplications.map((application) => [
      String(application.job_id),
      application.id,
    ]),
  );
  const { data: loserPlacements } = await dataProvider.getList<Placement>(
    "placements",
    {
      filter: { contact_id: loserId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  const placementUpdates = loserPlacements.map((placement) =>
    dataProvider.update<Placement>("placements", {
      id: placement.id,
      data: {
        contact_id: winnerId,
        application_id:
          winnerApplicationIdByJob.get(String(placement.job_id)) ??
          placement.application_id,
      },
      previousData: placement,
    }),
  );
  const { data: managedJobs } = await dataProvider.getList<Job>("jobs", {
    filter: { hiring_manager_id: loserId },
    pagination: { page: 1, perPage: 1000 },
    sort: { field: "id", order: "ASC" },
  });
  const jobUpdates = managedJobs.map((job) =>
    dataProvider.update<Job>("jobs", {
      id: job.id,
      data: { hiring_manager_id: winnerId },
      previousData: job,
    }),
  );

  // 4. Update winner contact with loser data
  const mergedEmails = mergeObjectArraysUnique(
    winnerContact.email_jsonb || [],
    loserContact.email_jsonb || [],
    (email) => email.email,
  );

  const mergedPhones = mergeObjectArraysUnique(
    winnerContact.phone_jsonb || [],
    loserContact.phone_jsonb || [],
    (phone) => phone.number,
  );

  const winnerUpdate = dataProvider.update<Contact>("contacts", {
    id: winnerId,
    data: {
      avatar:
        winnerContact.avatar && winnerContact.avatar.src
          ? winnerContact.avatar
          : loserContact.avatar,
      gender: winnerContact.gender ?? loserContact.gender,
      first_name: winnerContact.first_name ?? loserContact.first_name,
      last_name: winnerContact.last_name ?? loserContact.last_name,
      title: winnerContact.title ?? loserContact.title,
      company_id: winnerContact.company_id ?? loserContact.company_id,
      email_jsonb: mergedEmails,
      phone_jsonb: mergedPhones,
      linkedin_url: winnerContact.linkedin_url || loserContact.linkedin_url,
      background: winnerContact.background ?? loserContact.background,
      has_newsletter:
        winnerContact.has_newsletter ?? loserContact.has_newsletter,
      first_seen: winnerContact.first_seen ?? loserContact.first_seen,
      last_seen:
        winnerContact.last_seen > loserContact.last_seen
          ? winnerContact.last_seen
          : loserContact.last_seen,
      sales_id: winnerContact.sales_id ?? loserContact.sales_id,
      tags: mergeArraysUnique(
        winnerContact.tags || [],
        loserContact.tags || [],
      ),
      // Candidate profile: same rules as the merge_contacts edge function
      status: winnerContact.status ?? loserContact.status,
      current_company:
        winnerContact.current_company ?? loserContact.current_company,
      location: winnerContact.location ?? loserContact.location,
      skills: mergeArraysUnique(
        winnerContact.skills || [],
        loserContact.skills || [],
      ),
      expected_salary:
        winnerContact.expected_salary ?? loserContact.expected_salary,
      available_from:
        winnerContact.available_from ?? loserContact.available_from,
      source: winnerContact.source ?? loserContact.source,
      consent_legal_basis:
        winnerContact.consent_legal_basis ?? loserContact.consent_legal_basis,
      consent_date: winnerContact.consent_date ?? loserContact.consent_date,
      resume: winnerContact.resume ?? loserContact.resume,
      resume_text: winnerContact.resume_text ?? loserContact.resume_text,
      pronouns: winnerContact.pronouns ?? loserContact.pronouns,
      date_of_birth: winnerContact.date_of_birth ?? loserContact.date_of_birth,
      citizenship: winnerContact.citizenship ?? loserContact.citizenship,
      civilian_job: winnerContact.civilian_job ?? loserContact.civilian_job,
      city: winnerContact.city ?? loserContact.city,
      document_type: winnerContact.document_type ?? loserContact.document_type,
      document_number:
        winnerContact.document_number ?? loserContact.document_number,
      consent_source:
        winnerContact.consent_source ?? loserContact.consent_source,
      intake: winnerContact.intake ?? loserContact.intake,
    },
    previousData: winnerContact,
  });

  // Execute all updates
  await Promise.all([
    ...taskUpdates,
    ...noteUpdates,
    ...applicationUpdates,
    ...placementUpdates,
    ...jobUpdates,
    winnerUpdate,
  ]);

  // 5. The loser's permanent ID stays as an alias that resolves to the winner
  const { data: loserAliases } = await dataProvider.getList<CandidateIdAlias>(
    "candidate_id_aliases",
    {
      filter: { contact_id: loserId },
      pagination: { page: 1, perPage: 1000 },
      sort: { field: "id", order: "ASC" },
    },
  );
  await Promise.all([
    ...loserAliases.map((alias) =>
      dataProvider.update("candidate_id_aliases", {
        id: alias.id,
        data: { contact_id: winnerId },
        previousData: alias,
      }),
    ),
    ...(loserContact.candidate_code
      ? [
          dataProvider.create("candidate_id_aliases", {
            data: {
              alias_code: loserContact.candidate_code,
              contact_id: winnerId,
            },
          }),
        ]
      : []),
    // and the merge is logged in the append-only audit log
    dataProvider.create<AuditLogEntry>("audit_log", {
      data: {
        entity: "contact",
        entity_id: winnerId,
        action: "merge",
        field: "merged_contact",
        old_value: loserContact.candidate_code ?? null,
        new_value: winnerContact.candidate_code ?? null,
        sales_id: salesId ?? null,
        created_at: new Date().toISOString(),
      },
    }),
  ]);

  // 6. Delete the loser contact
  await dataProvider.delete<Contact>("contacts", {
    id: loserId,
    previousData: loserContact,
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

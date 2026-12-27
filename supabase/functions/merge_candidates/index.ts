import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { type Selectable } from "https://esm.sh/kysely@0.27.2";
import { db, type CandidatesTable, CompiledQuery } from "../_shared/db.ts";
import { corsHeaders, OptionsMiddleware } from "../_shared/cors.ts";
import { createErrorResponse } from "../_shared/utils.ts";
import { AuthMiddleware, UserMiddleware } from "../_shared/authentication.ts";
import { getUserStaffMember } from "../_shared/getUserStaffMember.ts";
import { sharesIdentifier } from "../_shared/samePerson.ts";
import { mergeSubmission } from "../_shared/mergeSubmission.ts";
import { parseMergeRequest } from "./validate.ts";

type Candidate = Selectable<CandidatesTable>;

// Helper functions to merge arrays
function mergeArraysUnique<T>(arr1: T[], arr2: T[]): T[] {
  return [...new Set([...arr1, ...arr2])];
}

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

function mergeCandidateData(winner: Candidate, loser: Candidate) {
  // Merge emails
  const mergedEmails = mergeObjectArraysUnique(
    winner.email_jsonb || [],
    loser.email_jsonb || [],
    (email: any) => email.email,
  );

  // Merge phones
  const mergedPhones = mergeObjectArraysUnique(
    winner.phone_jsonb || [],
    loser.phone_jsonb || [],
    (phone: any) => phone.number,
  );

  const selectedAvatar =
    winner.avatar && winner.avatar.src ? winner.avatar : loser.avatar;

  return {
    avatar: selectedAvatar ? (JSON.stringify(selectedAvatar) as any) : null,
    gender: winner.gender ?? loser.gender,
    first_name: winner.first_name ?? loser.first_name,
    last_name: winner.last_name ?? loser.last_name,
    title: winner.title ?? loser.title,
    unit_id: winner.unit_id ?? loser.unit_id,
    email_jsonb: JSON.stringify(mergedEmails) as any,
    phone_jsonb: JSON.stringify(mergedPhones) as any,
    linkedin_url: winner.linkedin_url || loser.linkedin_url,
    background: winner.background ?? loser.background,
    first_seen: winner.first_seen ?? loser.first_seen,
    last_seen:
      winner.last_seen && loser.last_seen
        ? winner.last_seen > loser.last_seen
          ? winner.last_seen
          : loser.last_seen
        : (winner.last_seen ?? loser.last_seen),
    staff_id: winner.staff_id ?? loser.staff_id,
    tags: mergeArraysUnique(winner.tags || [], loser.tags || []),
    // Candidate profile: the survivor keeps its values, gaps are filled from
    // the merged record, and both skill sets are kept
    status: winner.status ?? loser.status,
    current_company: winner.current_company ?? loser.current_company,
    location: winner.location ?? loser.location,
    skills: mergeArraysUnique(winner.skills || [], loser.skills || []),
    expected_salary: winner.expected_salary ?? loser.expected_salary,
    available_from: winner.available_from ?? loser.available_from,
    source: winner.source ?? loser.source,
    consent_legal_basis:
      winner.consent_legal_basis ?? loser.consent_legal_basis,
    consent_date: winner.consent_date ?? loser.consent_date,
    resume: winner.resume
      ? (JSON.stringify(winner.resume) as any)
      : loser.resume
        ? (JSON.stringify(loser.resume) as any)
        : null,
    resume_text: winner.resume_text ?? loser.resume_text,
    pronouns: winner.pronouns ?? loser.pronouns,
    date_of_birth: winner.date_of_birth ?? loser.date_of_birth,
    citizenship: winner.citizenship ?? loser.citizenship,
    civilian_job: winner.civilian_job ?? loser.civilian_job,
    city: winner.city ?? loser.city,
    document_type: winner.document_type ?? loser.document_type,
    document_number: winner.document_number ?? loser.document_number,
    consent_source: winner.consent_source ?? loser.consent_source,
    intake:
      (winner.intake ?? loser.intake)
        ? (JSON.stringify(winner.intake ?? loser.intake) as any)
        : null,
  };
}

/** bigint columns come back as BigInt, which JSON.stringify refuses */
const toJson = (value: unknown) =>
  JSON.stringify(value, (_key, item) =>
    typeof item === "bigint" ? Number(item) : item,
  );

/** How far a stage is: Declined, then the board order, then Recommended */
const stageRank = (stage: { kind: string; position: number }) =>
  stage.kind === "declined"
    ? -1
    : stage.kind === "recommended"
      ? Number.MAX_SAFE_INTEGER
      : stage.position;

/** Tables holding records that belong to an application */
const APPLICATION_RECORDS = [
  "application_stage_changes",
  "interviews",
  "candidate_notes",
  "tasks",
  "recommendation_letters",
] as const;

class MergeNotAllowed extends Error {}

async function mergeCandidates(
  loserId: number,
  winnerId: number,
  userId: string,
  isAdministrator: boolean,
) {
  try {
    return await db.transaction().execute(async (trx) => {
      // A merge moves applications of vacancies owned by other recruiters and
      // deletes a candidate, so recruiters may only merge records of the same
      // person (checked below). It runs with the function's own privileges;
      // the user context only tells the audit log who merged
      await trx.executeQuery(
        CompiledQuery.raw(
          "SELECT set_config('request.jwt.claim.sub', $1, true)",
          [userId],
        ),
      );

      // 1. Fetch both candidates
      const [winner, loser] = await Promise.all([
        trx
          .selectFrom("candidates")
          .selectAll()
          .where("id", "=", winnerId)
          .forUpdate()
          .executeTakeFirstOrThrow(),
        trx
          .selectFrom("candidates")
          .selectAll()
          .where("id", "=", loserId)
          .forUpdate()
          .executeTakeFirstOrThrow(),
      ]);

      // checked on the locked rows, so they cannot change before the merge
      if (!isAdministrator && !sharesIdentifier(winner, loser)) {
        throw new MergeNotAllowed(
          "Only an administrator can merge records that do not share a document number, phone or email",
        );
      }

      // 2. Reassign tasks from loser to winner
      await trx
        .updateTable("tasks")
        .set({ candidate_id: winnerId })
        .where("candidate_id", "=", loserId)
        .execute();

      // 3. Reassign notes from loser to winner
      await trx
        .updateTable("candidate_notes")
        .set({ candidate_id: winnerId })
        .where("candidate_id", "=", loserId)
        .execute();

      // 4. Move applications to the winner, skipping vacancies the winner is already in
      const winnerApplications = await trx
        .selectFrom("applications")
        .select(["id", "vacancy_id"])
        .where("candidate_id", "=", winnerId)
        .execute();
      const winnerVacancyIds = winnerApplications.map(
        (application) => application.vacancy_id,
      );
      let applicationsToMove = trx
        .updateTable("applications")
        .set({ candidate_id: winnerId })
        .where("candidate_id", "=", loserId);
      if (winnerVacancyIds.length > 0) {
        applicationsToMove = applicationsToMove.where(
          "vacancy_id",
          "not in",
          winnerVacancyIds,
        );
      }
      await applicationsToMove.execute();

      // An application to a vacancy the winner is already in is deleted with the
      // loser: its history, interviews, notes, tasks and letters first move to
      // the winner's application for that vacancy
      const duplicateApplications = await trx
        .selectFrom("applications")
        .select(["id", "vacancy_id"])
        .where("candidate_id", "=", loserId)
        .execute();
      for (const duplicate of duplicateApplications) {
        const kept = winnerApplications.find(
          (application) => application.vacancy_id === duplicate.vacancy_id,
        );
        if (!kept) continue;
        // The kept application takes the stage of the one that got further
        const [keptRow, droppedRow] = await Promise.all(
          [kept.id, duplicate.id].map((id) =>
            trx
              .selectFrom("applications as a")
              .innerJoin("pipeline_stages as s", "s.id", "a.stage_id")
              .select([
                "a.stage_id",
                "a.stage_entered_at",
                "a.rejection_reason",
                "a.rejected_at",
                "a.submitted_at",
                "a.submitted_by",
                "s.kind",
                "s.position",
              ])
              .where("a.id", "=", id)
              .executeTakeFirstOrThrow(),
          ),
        );
        const further = stageRank(droppedRow) > stageRank(keptRow);
        const submission = mergeSubmission(keptRow, droppedRow);
        if (further || submission) {
          await trx
            .updateTable("applications")
            .set({
              ...(further && {
                stage_id: droppedRow.stage_id,
                stage_entered_at: droppedRow.stage_entered_at,
                rejection_reason: droppedRow.rejection_reason,
                rejected_at: droppedRow.rejected_at,
              }),
              ...submission,
            })
            .where("id", "=", kept.id)
            .execute();
        }
        for (const table of APPLICATION_RECORDS) {
          await trx
            .updateTable(table)
            .set({ application_id: kept.id })
            .where("application_id", "=", duplicate.id)
            .execute();
        }
      }
      await trx
        .updateTable("recommendation_letters")
        .set({ candidate_id: winnerId })
        .where("candidate_id", "=", loserId)
        .execute();

      // 5. Merge and update winner candidate
      const mergedData = mergeCandidateData(
        winner as Candidate,
        loser as Candidate,
      );
      await trx
        .updateTable("candidates")
        .set(mergedData)
        .where("id", "=", winnerId)
        .execute();

      // 6. The loser's permanent ID stays as an alias that resolves to the winner
      await trx
        .updateTable("candidate_id_aliases")
        .set({ candidate_id: winnerId })
        .where("candidate_id", "=", loserId)
        .execute();
      if (loser.candidate_code) {
        await trx
          .insertInto("candidate_id_aliases")
          .values({ alias_code: loser.candidate_code, candidate_id: winnerId })
          .onConflict((conflict) =>
            conflict
              .column("alias_code")
              .doUpdateSet({ candidate_id: winnerId }),
          )
          .execute();
      }

      // 7. Log the merge in the append-only audit log
      const actor = await trx.executeQuery<{ id: number | null }>(
        CompiledQuery.raw("select public.current_staff_id() as id"),
      );
      // the log keeps what the merge discards: the losing record, and the values
      // the surviving one had before, filed under both ids
      const { fts: _loserFts, ...removed } = loser as Record<string, unknown>;
      const { fts: _winnerFts, ...before } = winner as Record<string, unknown>;
      const staffId = actor.rows[0]?.id ?? null;
      await trx
        .insertInto("audit_log")
        .values([
          {
            entity: "candidate",
            entity_id: winnerId,
            action: "merge",
            field: "merged_candidate",
            old_value: toJson(removed),
            new_value: toJson(before),
            staff_id: staffId,
          },
          {
            entity: "candidate",
            entity_id: loserId,
            action: "merge",
            field: "merged_into",
            old_value: JSON.stringify(loser.candidate_code),
            new_value: JSON.stringify(winner.candidate_code),
            staff_id: staffId,
          },
        ])
        .execute();

      // 8. Delete loser candidate
      await trx.deleteFrom("candidates").where("id", "=", loserId).execute();

      return { success: true, winnerId };
    });
  } catch (error) {
    console.error("Transaction failed:", error);
    throw error;
  }
}

Deno.serve(async (req: Request) =>
  OptionsMiddleware(req, async (req) =>
    AuthMiddleware(req, async (req) =>
      UserMiddleware(req, async (req, user) => {
        // Handle POST request
        if (req.method === "POST") {
          try {
            const staffMember = await getUserStaffMember(user);
            if (!staffMember || staffMember.disabled) {
              return createErrorResponse(403, "Not Authorized");
            }

            const request = parseMergeRequest(await req.json());

            if (!request) {
              return createErrorResponse(
                400,
                "Two different candidates are required",
              );
            }
            const { loserId, winnerId } = request;

            const result = await mergeCandidates(
              loserId,
              winnerId,
              user.id,
              staffMember.administrator === true,
            );

            return new Response(JSON.stringify(result), {
              headers: { "Content-Type": "application/json", ...corsHeaders },
            });
          } catch (error) {
            if (error instanceof MergeNotAllowed) {
              return createErrorResponse(403, error.message);
            }
            console.error("Merge failed:", error);
            return createErrorResponse(
              500,
              `Failed to merge candidates: ${
                error instanceof Error ? error.message : "Unknown error"
              }`,
            );
          }
        }

        return createErrorResponse(405, "Method Not Allowed");
      }),
    ),
  ),
);

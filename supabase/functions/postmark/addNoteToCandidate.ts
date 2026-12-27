import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import type { Attachment } from "./extractAndUploadAttachments.ts";
import { MAIL_PROVIDERS } from "./mailProvider.const.ts";

export const getOrCreateCandidateFromEmailInfo = async ({
  email,
  firstName,
  lastName,
  staffId,
  domain,
  employerName,
}: {
  email: string;
  firstName: string;
  lastName: string;
  staffId: number;
  domain: string;
  employerName: string;
}) => {
  // Check if the candidate already exists
  const { data: existingCandidate, error: fetchCandidateError } =
    await supabaseAdmin
      .from("candidates")
      .select("*")
      .contains("email_jsonb", JSON.stringify([{ email }]))
      // several candidates may share an address: take the oldest
      .order("id", { ascending: true })
      .limit(1)
      .maybeSingle();
  if (fetchCandidateError) {
    throw new Error(
      `Could not fetch candidate from database, email: ${email}, error: ${fetchCandidateError.message}`,
    );
  }

  if (existingCandidate) {
    return existingCandidate;
  }

  // Create the candidate
  const { data: newCandidates, error: createCandidateError } =
    await supabaseAdmin
      .from("candidates")
      .insert({
        first_name: firstName,
        last_name: lastName,
        email_jsonb: [{ email, type: "Work" }],
        // a public mail provider names no employer
        current_company: MAIL_PROVIDERS.includes(domain)
          ? null
          : employerName || null,
        staff_id: staffId,
        first_seen: new Date(),
        last_seen: new Date(),
        tags: [],
      })
      .select();
  if (createCandidateError || !newCandidates[0]) {
    throw new Error(
      `Could not create candidate in database, email: ${email}, error: ${createCandidateError?.message}`,
    );
  }
  return newCandidates[0];
};

export const findActiveStaffMemberByEmail = async (staffEmail: string) => {
  const normalizedEmail = staffEmail.trim().toLowerCase();

  const byPrimaryEmail = await supabaseAdmin
    .from("staff")
    .select("*")
    .eq("email", normalizedEmail)
    .neq("disabled", true)
    .maybeSingle();

  if (byPrimaryEmail.error || byPrimaryEmail.data) {
    return byPrimaryEmail;
  }

  const bySecondaryEmail = await supabaseAdmin
    .from("staff")
    .select("*")
    .contains("secondary_emails", JSON.stringify([normalizedEmail]))
    .neq("disabled", true)
    .order("id", { ascending: true })
    .limit(2);

  if (bySecondaryEmail.error) {
    return { data: null, error: bySecondaryEmail.error };
  }

  const matches = bySecondaryEmail.data ?? [];

  if (matches.length > 1) {
    console.error(
      `Ambiguous sender ${normalizedEmail}: registered as a secondary email by staff ${matches
        .map((staffMember: { id: number }) => staffMember.id)
        .join(", ")}. Refusing to attribute the note.`,
    );
    return { data: null, error: null };
  }

  return { data: matches[0] ?? null, error: null };
};

export const addNoteToCandidate = async ({
  staff,
  staffEmail,
  email,
  domain,
  firstName,
  lastName,
  noteContent,
  attachments,
  employerName,
}: {
  staff: { id: number };
  staffEmail: string;
  email: string;
  domain: string;
  firstName: string;
  lastName: string;
  noteContent: string;
  attachments: Attachment[];
  employerName: string;
}) => {
  const { candidate, error } = await getOrCreateCandidateFromEmailInfo({
    email,
    firstName,
    lastName,
    staffId: staff.id,
    domain,
    employerName,
  })
    .then((candidate) => ({
      candidate,
    }))
    .catch((error) => {
      return {
        error,
      };
    });

  if (error) {
    console.error(
      "Error in getOrCreateCandidateFromEmailInfo for email:",
      email,
      "staff:",
      staffEmail,
      "error:",
      error,
    );
    return new Response(
      `Could not get or create candidate from database, email: ${email}, staff: ${staffEmail}`,
      { status: 500 },
    );
  }

  // Add note to candidate
  const { error: createNoteError } = await supabaseAdmin
    .from("candidate_notes")
    .insert({
      candidate_id: candidate.id,
      text: noteContent,
      staff_id: staff.id,
      attachments,
    });
  if (createNoteError) {
    return new Response(
      `Could not add note to candidate ${email}, staff ${staffEmail}`,
      { status: 500 },
    );
  }

  await supabaseAdmin
    .from("candidates")
    .update({ last_seen: new Date() })
    .eq("id", candidate.id);
};

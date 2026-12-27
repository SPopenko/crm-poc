import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import type { Attachment } from "./extractAndUploadAttachments.ts";
import { MAIL_PROVIDERS } from "./mailProvider.const.ts";

export const getOrCreateUnitFromDomain = async ({
  domain,
  staffId,
  unitName,
  website,
}: {
  domain: string;
  staffId: number;
  unitName: string;
  website: string;
}) => {
  if (MAIL_PROVIDERS.includes(domain)) {
    // We don't want to create units for generic mail providers, as they are not really units and it would pollute the database with useless entries.
    return null;
  }

  // Check if the unit already exists
  const { data: existingUnit, error: fetchUnitError } = await supabaseAdmin
    .from("units")
    .select("*")
    .or(`website.eq.${website},name.eq.${unitName},name.eq.${domain}`)
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (fetchUnitError) {
    throw new Error(
      `Could not fetch units from database, name: ${domain}, error: ${fetchUnitError.message}`,
    );
  }

  if (existingUnit) {
    return existingUnit;
  }

  const { data: newUnits, error: createUnitError } = await supabaseAdmin
    .from("units")
    .insert({ name: unitName, staff_id: staffId, website })
    .select();
  if (createUnitError) {
    throw new Error(
      `Could not create unit in database, domain: ${domain}, error: ${createUnitError.message}`,
    );
  }
  return newUnits[0];
};

export const getOrCreateCandidateFromEmailInfo = async ({
  email,
  firstName,
  lastName,
  staffId,
  domain,
  unitName,
  website,
}: {
  email: string;
  firstName: string;
  lastName: string;
  staffId: number;
  domain: string;
  unitName: string;
  website: string;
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

  const unit = await getOrCreateUnitFromDomain({
    domain,
    staffId,
    unitName,
    website,
  });

  // Create the candidate
  const { data: newCandidates, error: createCandidateError } =
    await supabaseAdmin
      .from("candidates")
      .insert({
        first_name: firstName,
        last_name: lastName,
        email_jsonb: [{ email, type: "Work" }],
        unit_id: unit ? unit.id : null,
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
  unitName,
  website,
}: {
  staff: { id: number };
  staffEmail: string;
  email: string;
  domain: string;
  firstName: string;
  lastName: string;
  noteContent: string;
  attachments: Attachment[];
  unitName: string;
  website: string;
}) => {
  const { candidate, error } = await getOrCreateCandidateFromEmailInfo({
    email,
    firstName,
    lastName,
    staffId: staff.id,
    domain,
    unitName,
    website,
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

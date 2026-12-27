import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders, OptionsMiddleware } from "../_shared/cors.ts";
import { getSecretKey } from "../_shared/secretKey.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { createErrorResponse } from "../_shared/utils.ts";
import { newReference } from "./reference.ts";
import { senderAddress, senderHeader, senderNetwork } from "./source.ts";
import { splitFullName, validateApplication } from "./validate.ts";

/**
 * Public application form backend (story #78). No authentication: the form is
 * opened by candidates from a unit website.
 *
 *   GET  ?vacancy=<id>  -> { id, title, unit_name, who_can_apply } (open public vacancies only)
 *   POST { ...answers } -> { reference }
 *
 * Writes go through the service role, so the tables stay closed to anonymous
 * clients. Abuse protection: strict validation, a hidden honeypot field, and
 * hourly limits per sender, per sender network, per vacancy and overall, all
 * enforced by claim_apply_slot(). The limits are layered so that one sender or
 * network cannot use up what the others need.
 */

const LIMITS = {
  p_max_per_source: 5,
  p_max_per_network: 20,
  p_max_per_vacancy: 60,
  // Backstop against many networks at once
  p_max_total: 300,
};
const SENDER_HEADER = senderHeader(
  Deno.env.get("SUPABASE_URL"),
  Deno.env.get("APPLY_SENDER_HEADER"),
);
// A value of the configured candidate sources, so the list filter finds it
const SOURCE = "public-form";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

/** Keyed, so a stored value cannot be matched back to an address */
const hashAddress = async (address: string) => {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecretKey() || "apply"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(address));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
};

const findOpenVacancy = async (id: number) => {
  const { data } = await supabaseAdmin
    .from("vacancies")
    .select(
      "id, title, status, is_public, staff_id, pipeline_id, who_can_apply, units(name)",
    )
    .eq("id", id)
    .maybeSingle();
  return data && data.status === "active" && data.is_public ? data : null;
};

const handleGet = async (req: Request) => {
  const id = Number(new URL(req.url).searchParams.get("vacancy"));
  if (!Number.isInteger(id) || id <= 0) {
    return createErrorResponse(400, "Invalid vacancy");
  }
  const vacancy = await findOpenVacancy(id);
  if (!vacancy) return createErrorResponse(404, "Vacancy not found");
  const unit = Array.isArray(vacancy.units) ? vacancy.units[0] : vacancy.units;
  return json({
    id: vacancy.id,
    title: vacancy.title,
    unit_name: unit?.name ?? null,
    who_can_apply: vacancy.who_can_apply,
  });
};

const handlePost = async (req: Request) => {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return createErrorResponse(400, "Invalid JSON");
  }
  const result = validateApplication(body);
  if (!result.ok) {
    return createErrorResponse(422, "Invalid application", {
      errors: result.errors,
    });
  }
  const input = result.value;

  const vacancy = await findOpenVacancy(input.vacancyId);
  if (!vacancy) return createErrorResponse(404, "Vacancy not found");

  const address = senderAddress(req.headers, SENDER_HEADER);
  const { data: slot, error: slotError } = await supabaseAdmin.rpc(
    "claim_apply_slot",
    {
      p_source_hash: await hashAddress(address),
      p_network_hash: await hashAddress(senderNetwork(address)),
      p_vacancy_id: vacancy.id,
      ...LIMITS,
    },
  );
  if (slotError) {
    console.error("apply: rate limit check failed", slotError);
    return createErrorResponse(500, "Could not save the application");
  }
  if (slot == null) {
    return createErrorResponse(429, "Too many applications, try again later");
  }
  // A submission that could not be saved does not count against the limits
  const fail = async (message: string) => {
    await supabaseAdmin.from("apply_throttle").delete().eq("id", slot);
    return createErrorResponse(500, message);
  };

  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id")
    .eq("pipeline_id", vacancy.pipeline_id)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!stage) return fail("Vacancy has no pipeline");

  const isUkrainian = input.citizenship === "UA";
  const receivedAt = new Date().toISOString();
  const { firstName, lastName } = splitFullName(input.fullName);
  const reference = newReference();

  const { data: candidate, error: candidateError } = await supabaseAdmin
    .from("candidates")
    .insert({
      first_name: firstName,
      last_name: lastName,
      title: input.preferredRole,
      date_of_birth: input.dateOfBirth,
      citizenship: input.citizenship,
      document_type: isUkrainian ? "ua_id" : "Passport",
      document_number: input.documentNumber,
      phone_jsonb: [{ number: input.phone, type: "Mobile" }],
      email_jsonb: input.email ? [{ email: input.email, type: "Home" }] : [],
      source: SOURCE,
      consent_source: "public_form",
      consent_legal_basis: "consent",
      consent_date: receivedAt.slice(0, 10),
      first_seen: receivedAt,
      last_seen: receivedAt,
      intake: {
        source: SOURCE,
        website: input.website,
        utm_source: input.utmSource,
        utm_medium: input.utmMedium,
        utm_campaign: input.utmCampaign,
        form_language: input.language,
        received_at: receivedAt,
        reference,
        answers: {
          citizenship: isUkrainian ? "UA" : `foreign:${input.citizenship}`,
          preferred_role: input.preferredRole,
          relevant_experience: input.hasRelevantExperience,
        },
      },
    })
    .select("id")
    .single();
  if (candidateError || !candidate) {
    console.error("apply: candidate insert failed", candidateError);
    return fail("Could not save the application");
  }

  const { error: applicationError } = await supabaseAdmin
    .from("applications")
    .insert({
      vacancy_id: vacancy.id,
      candidate_id: candidate.id,
      stage_id: stage.id,
      source: SOURCE,
      staff_id: vacancy.staff_id,
    });
  if (applicationError) {
    console.error("apply: application insert failed", applicationError);
    await supabaseAdmin.from("candidates").delete().eq("id", candidate.id);
    return fail("Could not save the application");
  }

  return json({ reference }, 201);
};

Deno.serve((req) =>
  OptionsMiddleware(req, async (req) => {
    if (req.method === "GET") return handleGet(req);
    if (req.method === "POST") return handlePost(req);
    return createErrorResponse(405, "Method not allowed");
  }),
);

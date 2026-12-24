import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders, OptionsMiddleware } from "../_shared/cors.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { createErrorResponse } from "../_shared/utils.ts";
import { splitFullName, validateApplication } from "./validate.ts";

/**
 * Public application form backend (story #78). No authentication: the form is
 * opened by candidates from a unit website.
 *
 *   GET  ?vacancy=<id>  -> { id, title, unit_name, who_can_apply } (open public vacancies only)
 *   POST { ...answers } -> { candidate_code }
 *
 * Writes go through the service role, so the tables stay closed to anonymous
 * clients. Abuse protection: strict validation, a hidden honeypot field, a
 * per-source throttle (MAX_PER_HOUR submissions per hashed IP) and an overall
 * ceiling (MAX_TOTAL_PER_HOUR).
 */

const MAX_PER_HOUR = 5;
// The source comes from a request header, so the form also has an overall ceiling
const MAX_TOTAL_PER_HOUR = 100;
const SOURCE = "Public form";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

const hashSource = async (req: Request) => {
  const address =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const bytes = new TextEncoder().encode(address);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 32);
};

const findOpenVacancy = async (id: number) => {
  const { data } = await supabaseAdmin
    .from("jobs")
    .select(
      "id, title, status, is_public, sales_id, pipeline_id, who_can_apply, companies(name)",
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
  const unit = Array.isArray(vacancy.companies)
    ? vacancy.companies[0]
    : vacancy.companies;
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

  const ipHash = await hashSource(req);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("contacts")
    .select("id", { count: "exact", head: true })
    .eq("intake->>ip_hash", ipHash)
    .gte("intake->>received_at", since);
  const { count: totalCount } = await supabaseAdmin
    .from("contacts")
    .select("id", { count: "exact", head: true })
    .gte("intake->>received_at", since);
  if ((count ?? 0) >= MAX_PER_HOUR || (totalCount ?? 0) >= MAX_TOTAL_PER_HOUR) {
    return createErrorResponse(429, "Too many applications, try again later");
  }

  const { data: stage } = await supabaseAdmin
    .from("pipeline_stages")
    .select("id")
    .eq("pipeline_id", vacancy.pipeline_id)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!stage) return createErrorResponse(500, "Vacancy has no pipeline");

  const isUkrainian = input.citizenship === "UA";
  const receivedAt = new Date().toISOString();
  const { firstName, lastName } = splitFullName(input.fullName);

  const { data: contact, error: contactError } = await supabaseAdmin
    .from("contacts")
    .insert({
      first_name: firstName,
      last_name: lastName,
      contact_type: "candidate",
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
        ip_hash: ipHash,
        answers: {
          citizenship: isUkrainian ? "UA" : `foreign:${input.citizenship}`,
          preferred_role: input.preferredRole,
          relevant_experience: input.hasRelevantExperience,
        },
      },
    })
    .select("id, candidate_code")
    .single();
  if (contactError || !contact) {
    console.error("apply: contact insert failed", contactError);
    return createErrorResponse(500, "Could not save the application");
  }

  const { error: applicationError } = await supabaseAdmin
    .from("applications")
    .insert({
      job_id: vacancy.id,
      contact_id: contact.id,
      stage_id: stage.id,
      source: SOURCE,
      sales_id: vacancy.sales_id,
    });
  if (applicationError) {
    console.error("apply: application insert failed", applicationError);
    await supabaseAdmin.from("contacts").delete().eq("id", contact.id);
    return createErrorResponse(500, "Could not save the application");
  }

  return json({ candidate_code: contact.candidate_code }, 201);
};

Deno.serve((req) =>
  OptionsMiddleware(req, async (req) => {
    if (req.method === "GET") return handleGet(req);
    if (req.method === "POST") return handlePost(req);
    return createErrorResponse(405, "Method not allowed");
  }),
);

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { corsHeaders, OptionsMiddleware } from "../_shared/cors.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { extractApiKey, shapeVacancy, type VacancyRow } from "./shape.ts";

/**
 * Public read-only API (story #79): open public vacancies and the URL of the
 * hosted application form. Contract:
 * doc/src/content/docs/developers/public-api.mdx.
 *
 *   GET /functions/v1/public_vacancies[?unit=<id>]   header: x-api-key
 *
 * Read-only by construction: only GET is served and the function only selects.
 */

const MAX_ROWS = 500;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });

const sha256Hex = async (value: string) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const isValidKey = async (key: string) => {
  const { data } = await supabaseAdmin
    .from("api_keys")
    .select("id")
    .eq("key_hash", await sha256Hex(key))
    .is("revoked_at", null)
    .maybeSingle();
  return data !== null;
};

Deno.serve((request) =>
  OptionsMiddleware(request, async (req) => {
    if (req.method !== "GET") {
      return json({ error: "Method not allowed" }, 405);
    }
    const key = extractApiKey(req.headers);
    if (!key || !(await isValidKey(key))) {
      return json({ error: "Missing or invalid API key" }, 401);
    }

    const unitParam = new URL(req.url).searchParams.get("unit");
    const unitId = unitParam === null ? null : Number(unitParam);
    if (unitId !== null && (!Number.isInteger(unitId) || unitId <= 0)) {
      return json({ error: "Invalid unit" }, 400);
    }

    let query = supabaseAdmin
      .from("vacancies")
      .select(
        "id, title, position_code, who_can_apply, unit_id, units(id, name)",
      )
      .eq("status", "active")
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS);
    if (unitId !== null) query = query.eq("unit_id", unitId);

    const { data, error } = await query;
    if (error) {
      console.error("public_vacancies: query failed", error);
      return json({ error: "Could not read vacancies" }, 500);
    }
    const appUrl = Deno.env.get("APP_URL") ?? "";
    const vacancies = (data as VacancyRow[]).map((row) =>
      shapeVacancy(row, appUrl),
    );
    return json({ data: vacancies, meta: { total: vacancies.length } });
  }),
);

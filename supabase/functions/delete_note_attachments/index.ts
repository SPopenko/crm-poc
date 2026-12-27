import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { sql } from "https://esm.sh/kysely@0.27.2";
import { db } from "../_shared/db.ts";
import { ATTACHMENTS_BUCKET } from "../_shared/storageTypes.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import {
  getCandidateNames,
  type WebhookPayload,
} from "../_shared/candidateNames.ts";
import { getUnreferencedNames } from "../_shared/unreferencedFiles.ts";

// The note and candidate triggers call this function when files are dropped,
// sending the files as they were before the change. Only the database can call
// it: each request carries a secret that the triggers read from the vault.
//
// The payload is still not trusted: its attachments are only files we *may*
// delete. Each of them is deleted only if no row of the database still uses it.
const deleteNoteAttachments = async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method Not Allowed" }, 405);
  }

  if (!(await isFromDatabase(req))) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  let payload: WebhookPayload;
  try {
    payload = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400);
  }

  const candidates = getCandidateNames(payload);
  if (candidates.length === 0) {
    return jsonResponse({ status: "skipped", reason: "no_candidate_files" });
  }

  let paths: string[];
  try {
    paths = await getUnreferencedNames(candidates);
  } catch (error) {
    console.error("Failed to check note attachment references", { error });
    return jsonResponse(
      { error: "Failed to check note attachment references" },
      500,
    );
  }

  if (paths.length === 0) {
    return jsonResponse({ status: "skipped", reason: "still_referenced" });
  }

  const { data, error } = await supabaseAdmin.storage
    .from(ATTACHMENTS_BUCKET)
    .remove(paths);

  if (error) {
    console.error("Failed to delete note attachments", { paths, error });
    return jsonResponse({ error: "Failed to delete note attachments" }, 500);
  }

  return jsonResponse({ status: "ok", deleted: data.length });
};

Deno.serve(deleteNoteAttachments);

const isFromDatabase = async (req: Request): Promise<boolean> => {
  const secret = req.headers.get("x-cleanup-secret");
  if (!secret) return false;
  const { rows } = await sql<{ ok: boolean }>`
    select exists (
      select 1 from vault.decrypted_secrets
      where name = 'note_attachments_secret' and decrypted_secret = ${secret}
    ) as ok
  `.execute(db);
  return rows[0]?.ok === true;
};

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

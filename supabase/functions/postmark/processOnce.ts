import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";

const TABLE = "inbound_email_receipts";
const UNIQUE_VIOLATION = "23505";
// Longer than a function may run: an unfinished claim this old was abandoned
export const ABANDONED_AFTER_MS = 10 * 60 * 1000;

/** SHA-256, as hex, of what identifies one email across deliveries */
export const fingerprintEmail = async (
  parts: [
    sender: string,
    date: string | undefined,
    subject: string,
    body: string,
    recipients: (string | undefined)[],
    attachments: unknown[],
  ],
): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(parts)),
  );
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

/** Records the email; returns the response to send when it must not go on */
export type Claim = (fingerprint: string) => Promise<Response | undefined>;

// Any status but 200 and 403 makes Postmark deliver the email again later
const tryLater = () =>
  new Response("This email is still being processed", { status: 503 });

const recordFailure = (error: unknown) => {
  console.error("Could not record the email", error);
  return new Response("Could not record the email", { status: 500 });
};

/**
 * Runs a request handler that claims its email before writing anything, and
 * marks the claim as processed when the handler is done. Only a processed email
 * is acknowledged again. A claim is dropped on a server error; one that could
 * not be dropped or marked is taken over once abandoned, as a repeated note is
 * better than a lost email.
 */
export const processOnce = async (
  client: Pick<SupabaseClient, "from">,
  handle: (claim: Claim) => Promise<Response>,
): Promise<Response> => {
  let claimed: string | undefined;

  const takeOver = async (fingerprint: string) => {
    const { data, error } = await client
      .from(TABLE)
      .select("received_at, processed_at")
      .eq("fingerprint", fingerprint)
      .maybeSingle();
    if (error) return recordFailure(error);
    if (data?.processed_at) return new Response("Already processed");
    const now = Date.now();
    if (!data || now - Date.parse(data.received_at) < ABANDONED_AFTER_MS) {
      return tryLater();
    }
    // Matching the old time lets only one of two deliveries win
    const update = await client
      .from(TABLE)
      .update({ received_at: new Date(now).toISOString() })
      .eq("fingerprint", fingerprint)
      .eq("received_at", data.received_at)
      .select("fingerprint");
    if (update.error) return recordFailure(update.error);
    if (!update.data?.length) return tryLater();
    claimed = fingerprint;
    return undefined;
  };

  const claim: Claim = async (fingerprint) => {
    const { error } = await client.from(TABLE).insert({ fingerprint });
    if (!error) {
      claimed = fingerprint;
      return undefined;
    }
    if (error.code === UNIQUE_VIOLATION) return takeOver(fingerprint);
    return recordFailure(error);
  };

  const release = async () => {
    if (!claimed) return;
    const { error } = await client
      .from(TABLE)
      .delete()
      .eq("fingerprint", claimed);
    if (error) console.error("Could not release the email record", error);
  };

  const markProcessed = async () => {
    if (!claimed) return;
    const { error } = await client
      .from(TABLE)
      .update({ processed_at: new Date().toISOString() })
      .eq("fingerprint", claimed);
    if (error) console.error("Could not mark the email as processed", error);
  };

  try {
    const response = await handle(claim);
    await (response.status >= 500 ? release() : markProcessed());
    return response;
  } catch (error) {
    await release();
    throw error;
  }
};

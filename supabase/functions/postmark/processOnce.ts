import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";

const TABLE = "inbound_email_receipts";
const UNIQUE_VIOLATION = "23505";

/** SHA-256, as hex, of what identifies one email across deliveries */
export const fingerprintEmail = async (
  parts: [
    sender: string,
    date: string | undefined,
    subject: string,
    body: string,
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

/**
 * Runs a request handler that claims its email before writing anything. The
 * claim is dropped when the request fails with a server error, so that the
 * next delivery is processed.
 */
export const processOnce = async (
  client: Pick<SupabaseClient, "from">,
  handle: (claim: Claim) => Promise<Response>,
): Promise<Response> => {
  let claimed: string | undefined;

  const claim: Claim = async (fingerprint) => {
    const { error } = await client.from(TABLE).insert({ fingerprint });
    if (!error) {
      claimed = fingerprint;
      return undefined;
    }
    if (error.code === UNIQUE_VIOLATION) {
      return new Response("Already processed");
    }
    console.error("Could not record the email", error);
    return new Response("Could not record the email", { status: 500 });
  };

  const release = async () => {
    if (!claimed) return;
    const { error } = await client
      .from(TABLE)
      .delete()
      .eq("fingerprint", claimed);
    if (error) console.error("Could not release the email record", error);
  };

  try {
    const response = await handle(claim);
    if (response.status >= 500) await release();
    return response;
  } catch (error) {
    await release();
    throw error;
  }
};

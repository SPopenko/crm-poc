// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {
  addNoteToCandidate,
  findActiveStaffMemberByEmail,
} from "./addNoteToCandidate.ts";
import {
  getForwardedMailContent,
  getForwardedSender,
  stripSubjectForwardingPrefix,
} from "./forwardedParser.ts";
import { extractMailCandidateData } from "./extractMailCandidateData.ts";
import { getExpectedAuthorization } from "./getExpectedAuthorization.ts";
import { getNoteContent } from "./getNoteContent.ts";
import { type Claim, fingerprintEmail, processOnce } from "./processOnce.ts";
import { filterRecipients } from "./filterRecipients.ts";
import {
  extractAndUploadAttachments,
  removeUploadedAttachments,
} from "./extractAndUploadAttachments.ts";
import { supabaseAdmin } from "../_shared/supabaseAdmin.ts";
import { isSenderAuthenticated, isSingleAuthor } from "./senderAuth.ts";
import { senderAddress, senderHeader } from "../apply/source.ts";

const webhookUser = Deno.env.get("POSTMARK_WEBHOOK_USER");
const webhookPassword = Deno.env.get("POSTMARK_WEBHOOK_PASSWORD");
const INBOUND_EMAIL = (Deno.env.get("VITE_INBOUND_EMAIL") || "").toLowerCase();
if (!webhookUser || !webhookPassword) {
  throw new Error(
    "Missing POSTMARK_WEBHOOK_USER or POSTMARK_WEBHOOK_PASSWORD env variable",
  );
}

// One email writes a note per recipient: bound what one message can create
const MAX_RECIPIENTS = 10;
const MAX_ATTACHMENTS = 20;
const MAX_BODY_LENGTH = 100_000;

const rawAuthorizedIPs = Deno.env.get("POSTMARK_WEBHOOK_AUTHORIZED_IPS");
if (!rawAuthorizedIPs) {
  throw new Error("Missing POSTMARK_WEBHOOK_AUTHORIZED_IPS env variable");
}

Deno.serve((req) =>
  processOnce(supabaseAdmin, (claim) => handleRequest(req, claim)),
);

const handleRequest = async (req: Request, claim: Claim) => {
  let response: Response | undefined;

  response = checkRequestTypeAndHeaders(req);
  if (response) return response;

  const json = await req.json();
  response = checkBody(json);
  if (response) return response;

  const { FromFull, Attachments } = json;
  let { ToFull, TextBody, Subject } = json;

  const staffEmail = (FromFull.Email || "").toLowerCase();
  if (!staffEmail) {
    // Return a 403 to let Postmark know that it's no use to retry this request
    // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
    return new Response(
      `Could not extract staff email from FromFull: ${FromFull}`,
      { status: 403 },
    );
  }

  if (
    !isSenderAuthenticated(json.Headers) ||
    !isSingleAuthor(json.From, staffEmail, json.Headers)
  ) {
    return new Response("Sender could not be verified (DKIM)", {
      status: 403,
    });
  }

  // Taken from the email as received, before a forwarded one is rewritten
  const fingerprint = await fingerprintEmail([
    staffEmail,
    json.Date,
    json.Subject,
    json.TextBody,
    // The same text to other people, or with other files, is another email
    (json.ToFull ?? []).map((to: { Email?: string }) => to.Email).sort(),
    (Attachments ?? []).map(
      (file: { Name?: string; ContentLength?: number }) => [
        file.Name,
        file.ContentLength,
      ],
    ),
  ]);

  const allStaff = await supabaseAdmin
    .from("staff")
    .select("email, secondary_emails");

  if (allStaff.error) {
    console.error("Could not fetch staff emails:", allStaff.error);
    return new Response("Could not fetch staff from database", { status: 500 });
  }

  const staffEmails =
    allStaff.data
      ?.flatMap((s: { email: string; secondary_emails: string[] }) => [
        s.email,
        ...s.secondary_emails,
      ])
      .map((email: string) => email.toLowerCase()) ?? [];

  const firstToEmail = (ToFull[0]?.Email || "").toLowerCase();

  // If we have an INBOUND_EMAIL and the email is sent only to the inbound email address, and the sender is a known staff email,
  // then we can try to extract the real recipient email from the body of the email
  if (
    INBOUND_EMAIL &&
    ToFull.length === 1 &&
    firstToEmail === INBOUND_EMAIL &&
    staffEmails.includes(staffEmail)
  ) {
    const sender = getForwardedSender(TextBody);
    if (
      !sender ||
      sender.email === INBOUND_EMAIL ||
      staffEmails.includes(sender.email)
    ) {
      // Return a 403 to let Postmark know that it's no use to retry this request
      // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
      return new Response(
        `Could not extract recipient email from transferred email body.`,
        { status: 403 },
      );
    }
    ToFull = [{ Email: sender.email, Name: "" }];
    // The note keeps the original From line, so staff see who really wrote it
    TextBody = `${sender.line}\n\n${getForwardedMailContent(TextBody)}`;
    Subject = stripSubjectForwardingPrefix(Subject);
  }

  // After the forwarding branch, which needs the original single recipient
  const recipients = filterRecipients<{ Email: string; Name: string }>(ToFull, {
    inboundEmail: INBOUND_EMAIL,
    staffEmails,
  });
  if (recipients.length === 0) {
    // Return a 403 to let Postmark know that it's no use to retry this request
    // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
    return new Response("No recipient to file this email under", {
      status: 403,
    });
  }

  const noteContent = getNoteContent(Subject, TextBody);

  const candidates = extractMailCandidateData(recipients);

  const { data: staff, error: fetchStaffError } =
    await findActiveStaffMemberByEmail(staffEmail);

  if (fetchStaffError) {
    console.error(
      "Could not fetch the sender's staff member:",
      fetchStaffError,
    );
    return new Response(
      `Could not fetch staff from database, email: ${staffEmail}`,
      { status: 500 },
    );
  }

  if (!staff) {
    // Return a 403 to let Postmark know that it's no use to retry this request
    // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
    return new Response(
      `Unable to find (active) staff in database, email: ${staffEmail}`,
      { status: 403 },
    );
  }

  const alreadyHandled = await claim(fingerprint);
  if (alreadyHandled) return alreadyHandled;

  const attachments = await extractAndUploadAttachments(Attachments);

  const failedCandidates: string[] = [];

  for (const {
    firstName,
    lastName,
    email,
    domain,
    employerName,
  } of candidates) {
    if (!email) {
      // Return a 403 to let Postmark know that it's no use to retry this request
      // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
      return new Response(`Could not extract email from ToFull: ${ToFull}`, {
        status: 403,
      });
    }

    const errorResponse = await addNoteToCandidate({
      staff,
      staffEmail,
      email,
      domain,
      firstName,
      lastName,
      noteContent,
      attachments,
      employerName,
    });

    if (errorResponse) {
      console.error(
        `Could not add the note for ${email}: ${await errorResponse.text()}`,
      );
      failedCandidates.push(email);
    }
  }

  if (failedCandidates.length) {
    // A partial failure answers 403 so Postmark does not redeliver: the notes
    // already written are not idempotent and would be duplicated. When every
    // candidate failed there is no note to duplicate, so a retry is safe.
    // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
    const status = failedCandidates.length === candidates.length ? 500 : 403;
    if (status === 500) {
      await removeUploadedAttachments(attachments);
    }
    return new Response(
      `Could not add the note for: ${failedCandidates.join(", ")}`,
      { status },
    );
  }

  return new Response("OK");
};

const checkRequestTypeAndHeaders = (req: Request) => {
  // Only allow known IP addresses. A caller writes what it likes into
  // x-forwarded-for, so only the address set by the platform's proxy counts
  const address = senderAddress(
    req.headers,
    senderHeader(Deno.env.get("SUPABASE_URL"), undefined),
  );
  const authorizedIPs = rawAuthorizedIPs
    .split(",")
    .map((ip: string) => ip.trim());
  if (!authorizedIPs.includes(address)) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Only allow POST requests
  if (req.method !== "POST") {
    return new Response(null, { status: 405 });
  }

  // Check the Authorization header
  const expectedAuthorization = getExpectedAuthorization(
    webhookUser,
    webhookPassword,
  );
  const authorization = req.headers.get("Authorization");
  if (authorization !== expectedAuthorization) {
    return new Response("Unauthorized", { status: 401 });
  }
};

// deno-lint-ignore no-explicit-any
const checkBody = (json: any) => {
  const { ToFull, FromFull, Subject, TextBody, Attachments } = json;

  // In case of incorrect request data, we
  // return a 403 to let Postmark know that it's no use to retry this request
  // https://postmarkapp.com/developer/webhooks/inbound-webhook#errors-and-retries
  if (!ToFull || !ToFull.length)
    return new Response("Missing parameter: ToFull", { status: 403 });
  if (!FromFull)
    return new Response("Missing parameter: FromFull", { status: 403 });
  if (!Subject)
    return new Response("Missing parameter: Subject", { status: 403 });
  if (!TextBody)
    return new Response("Missing parameter: TextBody", {
      status: 403,
    });
  if (ToFull.length > MAX_RECIPIENTS)
    return new Response("Too many recipients", { status: 403 });
  if ((Attachments?.length ?? 0) > MAX_ATTACHMENTS)
    return new Response("Too many attachments", { status: 403 });
  if (TextBody.length > MAX_BODY_LENGTH)
    return new Response("TextBody too long", { status: 403 });
};

/* To invoke locally:
  1. Run `make start`
  2. Make sure to have a Staff with email "support@postmarkapp.com" (create it if needed)
  3. OPTIONAL: Create a Candidate with email "firstname.lastname@example.com"
  4. In another terminal, run `make start-supabase-functions`
  5. In another terminal, make an HTTP request:
  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/postmark' \
    --header 'Content-Type: application/json' \
    --header 'Authorization: Basic dGVzdHVzZXI6dGVzdHB3ZA==' \
    --data '{
        "FromName": "Postmarkapp Support",
        "From": "support@postmarkapp.com",
        "FromFull": {
            "Email": "support@postmarkapp.com",
            "Name": "Postmarkapp Support",
            "MailboxHash": ""
        },
        "To": "\"Firstname Lastname\" <firstname.lastname@example.com>",
        "ToFull": [
            {
            "Email": "firstname.lastname@example.com",
            "Name": "Firstname Lastname",
            "MailboxHash": "SampleHash"
            }
        ],
        "Cc": "\"First Cc\" <firstcc@postmarkapp.com>, secondCc@postmarkapp.com",
        "CcFull": [
            {
            "Email": "firstcc@postmarkapp.com",
            "Name": "First Cc",
            "MailboxHash": ""
            },
            {
            "Email": "secondCc@postmarkapp.com",
            "Name": "",
            "MailboxHash": ""
            }
        ],
        "Bcc": "\"First Bcc\" <firstbcc@postmarkapp.com>, secondbcc@postmarkapp.com",
        "BccFull": [
            {
            "Email": "firstbcc@postmarkapp.com",
            "Name": "First Bcc",
            "MailboxHash": ""
            },
            {
            "Email": "secondbcc@postmarkapp.com",
            "Name": "",
            "MailboxHash": ""
            }
        ],
        "OriginalRecipient": "firstname.lastname@example.com",
        "Subject": "Test subject",
        "MessageID": "73e6d360-66eb-11e1-8e72-a8904824019b",
        "ReplyTo": "replyto@postmarkapp.com",
        "MailboxHash": "SampleHash",
        "Date": "Fri, 1 Aug 2014 16:45:32 -04:00",
        "TextBody": "This is a test text body.",
        "HtmlBody": "<html><body><p>This is a test html body.</p></body></html>",
        "StrippedTextReply": "This is the reply text",
        "Tag": "TestTag",
        "Headers": [
            {
            "Name": "X-Header-Test",
            "Value": ""
            },
            {
            "Name": "X-Spam-Status",
            "Value": "No"
            },
            {
            "Name": "X-Spam-Score",
            "Value": "-0.1"
            },
            {
            "Name": "X-Spam-Tests",
            "Value": "DKIM_SIGNED,DKIM_VALID,DKIM_VALID_AU,SPF_PASS"
            }
        ],
        "Attachments": [
            {
            "Name": "test.txt",
            "Content": "VGhpcyBpcyBhdHRhY2htZW50IGNvbnRlbnRzLCBiYXNlLTY0IGVuY29kZWQu",
            "ContentType": "text/plain",
            "ContentLength": 45
            }
        ]
      }'

      
  To trigger the email forwarding feature, you can change the "To" and "ToFull" fields to have the INBOUND_EMAIL, and add an email address that is neither a staff nor the INBOUND_EMAIL, for example:
  curl -i --location --request POST 'http://127.0.0.1:54321/functions/v1/postmark' \
    --header 'Content-Type: application/json' \
    --header 'Authorization: Basic dGVzdHVzZXI6dGVzdHB3ZA==' \
    --data '{
      "FromName": "Postmarkapp Support",
      "MessageStream": "inbound",
      "From": "support@postmarkapp.com",
      "FromFull": {
        "Email": "support@postmarkapp.com",
        "Name": "Postmarkapp Support",
        "MailboxHash": ""
      },
      "To": "2aff30e603e54dc3eb556bd9e03ee099@inbound.postmarkapp.com",
      "ToFull": [
        {
          "Email": "2aff30e603e54dc3eb556bd9e03ee099@inbound.postmarkapp.com",
          "Name": "",
          "MailboxHash": ""
        }
      ],
      "Cc": "",
      "CcFull": [],
      "Bcc": "",
      "BccFull": [],
      "OriginalRecipient": "2aff30e603e54dc3eb556bd9e03ee099@inbound.postmarkapp.com",
      "Subject": "Fwd: Test for forwarding mail",
      "MessageID": "32dcbecb-57d0-476e-9591-c747808cb599",
      "ReplyTo": "",
      "MailboxHash": "",
      "Date": "Thu, 5 Mar 2026 10:41:26 +0100",
      "TextBody": "---------- Forwarded message ---------\nFrom : Original Recipient <original.recipient@unit.com>\nDate: Fri, 1 Aug 2014 16:45:32 -04:00\nSubject: Test for forwarding mail\nTo: Postmarkapp Support <support@postmarkapp.com>\n\n\nThe transferred message body\n",
      "HtmlBody": "<div dir=\"ltr\"><br><br><div class=\"gmail_quote gmail_quote_container\"><div dir=\"ltr\" class=\"gmail_attr\">---------- Forwarded message ---------<br>From: <strong class=\"gmail_sendername\" dir=\"auto\">Original Recipient</strong> <span dir=\"auto\">&lt;<a href=\"mailto:original.recipient@unit.com\">original.recipient@unit.com</a>&gt;</span><br>Date: Fri, 1 Aug 2014 16:45:32 -04:00<br>Subject: Test for forwarding mail<br>To: Postmarkapp Support &lt;<a href=\"mailto:support@postmarkapp.com\">support@postmarkapp.com</a>&gt;<br></div><br><br><div dir=\"ltr\">The transferred message body</div>\n</div></div>\n",
      "StrippedTextReply": "",
      "Tag": "",
      "Headers": [
            {
                "Name": "X-Header-Test",
                "Value": ""
            },
            {
                "Name": "X-Spam-Status",
                "Value": "No"
            },
            {
                "Name": "X-Spam-Score",
                "Value": "-0.1"
            },
            {
                "Name": "X-Spam-Tests",
                "Value": "DKIM_SIGNED,DKIM_VALID,DKIM_VALID_AU,SPF_PASS"
            }
      ],
      "Attachments": []
    }'

*/

# Files, personal data and the audit log

## Files (`attachments` bucket)

- Private. A file is read through a signed URL that expires.
- Signed-in users upload and read. They do not delete: only the
  `delete_note_attachments` function removes files, and only files no record uses.
- At most 25 MB, and only the types listed in
  `supabase/functions/_shared/storageTypes.ts`. Anything else is stored as
  `application/octet-stream`, so it downloads instead of opening.
- A preview of a picked file opens in the browser only for PDF and raster images.
- Files go when the last record using them drops them: a note edited or deleted,
  a candidate's resume or picture replaced, a candidate deleted, through the app,
  the API or the assistant connection. Changes made by direct SQL (merge,
  migrations) never remove files.
- The cleanup function accepts calls from database triggers only, authenticated
  by the `note_attachments_secret` vault secret.

## Personal data

- The mobile layout saves only settings (configuration, pipelines, stages, tags)
  in the browser for offline use.
- The applicant's network address is not stored on the candidate record.
- The smoke test uploads no screenshots of the deployed app.
- Identity document numbers and birth dates are not copied into the audit log.

## Audit log and deletes

- Append-only (one exception under Retention). No foreign key to `sales`.
- Logs creations, changes and deletions of candidates, vacancies, applications,
  interviews, letters, notes and units; deletions of stage history; changes of a
  recruiter's role, status and email, each with the person who made it.
- A changed identity value or free text is logged without the value. A deleted
  candidate or note is logged by its references only. A deleted letter is kept
  whole, because it is an issued document.
- Recruiters read the change history of candidates, vacancies and applications.
  Everything else is for administrators, as is the history of a candidate who
  has been deleted or merged away.
- An issued letter is never edited. A recruiter can delete it and issue a new one.
  The number of a deleted letter is never used again, not even for the same
  application: the audit log keeps it, also after the retention purge.
- A recruiter changes applications, interviews, stage history and letters only
  while the vacancy is open.

## Login email

- Only an administrator changes a login email, in the CRM. The database refuses
  any other change, including the auth server's own `PUT /user` and the Supabase
  dashboard. Single sign-on accounts follow their identity provider.
- A recruiter deletes an own vacancy only while it is open and has no
  applications. A candidate has no link to a unit: the employer is kept as text.

## Inbound email

- A message is accepted only with a valid DKIM signature of the sender's own
  domain (`DKIM_VALID_AU` in `X-Spam-Tests`). A sender domain without DKIM is
  refused.
- The `From` header must name that sender and no other address.
- The webhook accepts the allowed addresses only, read from the header the
  platform's proxy sets.
- A forwarded message is filed under the address on its quoted `From` line, which
  is kept in the note. It is the first `From` line of the text. Without one clear
  address the message is refused.
- Limits: 10 recipients, 20 attachments, 100,000 characters of text.
- Notes render only what Markdown produces: no styles, forms or images.

## Retention

No record is erased automatically. 12 months after a candidate's last closed
application (recommended, declined, or its vacancy closed), an administrator can
erase, in Settings, Data retention:

- the identity document number and birth date on the candidate, and in the audit
  log;
- the text of that candidate's deleted letters in the audit log. For a letter of a
  candidate with no applications, 12 months after the deletion.

This is the only change allowed to audit rows: values are blanked, no row is
removed. Candidates who never applied, issued letters and resume files are kept.

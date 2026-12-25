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
  a candidate's resume or picture replaced, a candidate deleted. Changes made by
  direct SQL (merge, migrations) never remove files.
- The cleanup function accepts calls from database triggers only, authenticated
  by the `note_attachments_secret` vault secret.

## Personal data

- The mobile layout saves only settings (configuration, pipelines, stages, tags)
  in the browser for offline use.
- The applicant's network address is not stored on the candidate record.
- The smoke test uploads no screenshots of the deployed app.
- Identity document numbers and birth dates are not copied into the audit log.

## Audit log and deletes

- Append-only. No foreign key to `sales`.
- Logs creations, changes and deletions of candidates, vacancies, applications,
  interviews, letters, notes and units; deletions of stage history; changes of a
  recruiter's role, status and email.
- A changed identity value or free text is logged without the value. A deleted
  candidate or note is logged by its references only. A deleted letter is kept
  whole, because it is an issued document.
- Recruiters read the change history of candidates, vacancies and applications.
  Everything else is for administrators.
- A recruiter deletes an own vacancy only while it is open and has no
  applications. Deleting a unit keeps the candidates linked to it.

## Inbound email

- A message is accepted only with a valid DKIM signature of the sender's own
  domain (`DKIM_VALID_AU` in `X-Spam-Tests`). A sender domain without DKIM is
  refused.
- A forwarded message is filed under the address on its quoted `From` line, which
  is kept in the note. Without one clear address the message is refused.
- Limits: 10 recipients, 20 attachments, 100,000 characters of text.
- Notes render only what Markdown produces: no styles, forms or images.

## Retention (open)

No record is erased automatically. Identity document numbers stay on the
candidate as long as the candidate record does.

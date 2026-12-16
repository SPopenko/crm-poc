# E01 — Settings: building blocks, not modules

**Wave 1 · Hard depends on: E00 · Soft: E02 (shares the Settings page)**

## Goal

A tech agency, an executive search firm and an in-house team configure the same
app differently from Settings, with no code changes.

## How it should work

Settings has tabs (layout in [screens.md § Settings](../design/screens.md#settings-e01--e02)).
E01 owns every tab except Pipelines and Job types:

- **Branding**: app title and logos (existing behaviour, kept).
- **Candidates**: candidate statuses (label + colour, reorderable), sources,
  rejection reasons. "Position filled" cannot be deleted (lock icon + tooltip)
  because the job-filled flow uses it.
- **Activity**: note types, task types. The "Call/Email/WhatsApp/Meeting/LinkedIn"
  note types back the quick actions; they can be renamed, not removed.
- **Clients & placements**: default fee % (prefills new clients), guarantee days
  (default guarantee end), currency, industries.
- **Tags**: existing tag manager.
- Each tab saves to `configuration.config`; Cancel reverts; "Reset to defaults"
  per tab with confirm.
- A value still used (e.g. a source on 40 candidates) can be renamed (label) but
  deleting it warns "Used by 40 candidates — they keep the old value".

## Acceptance criteria

- [ ] Each list setting supports add, rename, reorder, delete, and is used by the screens that consume it (candidate form, filters, note composer, rejection dialog, client form).
- [ ] Default fee % prefills the client form; guarantee days prefills the placement dialog (via config).
- [ ] Locked values cannot be deleted.
- [ ] Settings persist across reload on Supabase and in a FakeRest session.
- [ ] Tests: settings form validation and persistence; one e2e: change a rejection reason, see it in the reject dialog.

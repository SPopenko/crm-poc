import type { I18nProvider } from "ra-core";

// Rules (database functions, their demo copies) and Postgres report errors in
// English. Screens pass that message to `notify`, which translates it: these
// patterns turn it into a catalog key, under `crm.errors`.
const SERVER_ERRORS: [RegExp, string][] = [
  [/^Invalid login credentials$/, "invalid_credentials"],
  [/^The vacancy is closed$/, "vacancy_closed"],
  [/^Only an active vacancy can be closed$/, "vacancy_not_active"],
  [/^A vacancy is closed as filled or cancelled$/, "vacancy_outcome"],
  [/^A closed vacancy is not reopened$/, "vacancy_reopen"],
  [/^Only an administrator can edit a closed vacancy$/, "admin_only"],
  [/^Only an administrator can /, "admin_only"],
  [/^Only the working recruiter or an administrator/, "working_recruiter_only"],
  [/^A rejection reason is required$/, "rejection_reason_required"],
  [/^The target stage must belong to the same pipeline$/, "other_pipeline"],
  [/^This pipeline has no stage to add candidates to$/, "no_entry_stage"],
  [/^This pipeline has no rejected stage$/, "no_rejected_stage"],
  [/^A letter is issued for a move to Recommended$/, "letter_stage"],
  [/^(Application|Vacancy|Stage) not found$/, "not_found"],
  [/^A record id cannot be changed$/, "forbidden"],
  [/violates foreign key constraint/, "in_use"],
  [/violates row-level security policy|^permission denied /, "forbidden"],
  [/duplicate key value violates unique constraint/, "duplicate"],
  [/violates (check|not-null) constraint|^invalid input syntax/, "invalid"],
  // PostgREST, when the row to change is gone or hidden from this user
  [/JSON object requested|Cannot coerce the result/, "not_saved"],
];

/** The catalog key of a known server error message */
export const serverErrorKey = (message: string): string | undefined => {
  const match = SERVER_ERRORS.find(([pattern]) => pattern.test(message));
  return match && `crm.errors.${match[1]}`;
};

export const withServerErrors = (provider: I18nProvider): I18nProvider => ({
  ...provider,
  translate: (key, options) =>
    provider.translate(serverErrorKey(key) ?? key, options),
});

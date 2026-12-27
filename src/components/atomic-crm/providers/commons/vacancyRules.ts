import type { Identifier } from "ra-core";

/**
 * Who may work a vacancy (story #52, decisions D8 and D9 of
 * adr/ADR-0036-product-decisions.md).
 *
 * - Every recruiter sees everything.
 * - A vacancy has at most one working recruiter (`staff_id`). Any recruiter can
 *   take an unassigned vacancy; only an administrator can reassign it.
 * - Only the working recruiter or an administrator moves the vacancy's
 *   candidates, schedules interviews and issues the letter.
 *
 * Supabase enforces the same rules with RLS (`can_work_vacancy` and the vacancies
 * update policy in supabase/schemas/05_policies.sql); the FakeRest provider
 * calls these functions so the demo behaves the same.
 */
export interface Recruiter {
  id: Identifier;
  administrator: boolean;
}

const sameId = (a: Identifier | null | undefined, b: Identifier) =>
  a != null && String(a) === String(b);

export const canWorkVacancy = (
  vacancy: { staff_id?: Identifier | null },
  recruiter: Recruiter,
): boolean => recruiter.administrator || sameId(vacancy.staff_id, recruiter.id);

/** Edit a vacancy, take it (null -> me), release it (me -> null) or reassign it (admin) */
export const canUpdateVacancy = (
  previous: { staff_id?: Identifier | null },
  next: { staff_id?: Identifier | null },
  recruiter: Recruiter,
): boolean => {
  if (recruiter.administrator) return true;
  const mayTouch = (vacancy: { staff_id?: Identifier | null }) =>
    vacancy.staff_id == null || sameId(vacancy.staff_id, recruiter.id);
  return mayTouch(previous) && mayTouch(next);
};

export class VacancyOwnershipError extends Error {
  constructor() {
    super("Only the working recruiter or an administrator can do this");
    this.name = "VacancyOwnershipError";
  }
}

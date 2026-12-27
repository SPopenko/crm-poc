/**
 * Which submission a merge keeps when both candidates have an application to the
 * same vacancy, shared by the merge_candidates edge function and the demo
 * provider. It does not depend on how far either application got.
 */

export interface Submission<At, By> {
  submitted_at?: At | null;
  submitted_by?: By | null;
}

const timeOf = (at: unknown) =>
  at == null ? Infinity : new Date(at as string | Date).getTime();

/**
 * The submission fields the kept application must change to, or null when it
 * already holds them. The earlier submission wins, date and recruiter together;
 * a missing recruiter is filled from the other application.
 */
export const mergeSubmission = <At extends string | Date, By>(
  kept: Submission<At, By>,
  dropped: Submission<At, By>,
): { submitted_at: At | null; submitted_by: By | null } | null => {
  const [chosen, other] =
    timeOf(dropped.submitted_at) < timeOf(kept.submitted_at)
      ? [dropped, kept]
      : [kept, dropped];
  const submitted_at = chosen.submitted_at ?? null;
  const submitted_by = chosen.submitted_by ?? other.submitted_by ?? null;
  const unchanged =
    submitted_at === (kept.submitted_at ?? null) &&
    submitted_by === (kept.submitted_by ?? null);
  return unchanged ? null : { submitted_at, submitted_by };
};

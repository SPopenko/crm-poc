/**
 * The two records of a merge must be two different candidates: merging a record
 * into itself would delete it. Returns null when the request is not usable.
 */
export const parseMergeRequest = (body: unknown) => {
  const input = (body ?? {}) as Record<string, unknown>;
  const loserId = Number(input.loserId);
  const winnerId = Number(input.winnerId);
  const isId = (id: number) => Number.isSafeInteger(id) && id > 0;
  if (!isId(loserId) || !isId(winnerId) || loserId === winnerId) return null;
  return { loserId, winnerId };
};

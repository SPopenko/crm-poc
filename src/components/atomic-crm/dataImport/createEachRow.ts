export type RowError = { index: number; message: string };

const toMessage = (reason: unknown): string =>
  reason instanceof Error
    ? reason.message
    : typeof reason === "object" && reason && "message" in reason
      ? String((reason as { message: unknown }).message)
      : String(reason);

/**
 * Creates one record per row and reports how many actually landed, with the
 * reason each refused row failed (index within the given creates).
 *
 * `Promise.all` would reject on the first row the database refuses while the
 * other creates have already fired, so `usePapaParse` counted a whole batch as
 * failed even though most of its records existed - users then fixed the file
 * and re-imported, duplicating everything that had gone through. Settling every
 * create instead keeps the report in line with what was written.
 */
export const createEachRowDetailed = async (
  creates: Promise<unknown>[],
): Promise<{ created: number; errors: RowError[] }> => {
  const results = await Promise.allSettled(creates);
  const errors: RowError[] = [];
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error("Failed to import a row", result.reason);
      errors.push({ index, message: toMessage(result.reason) });
    }
  });
  return { created: results.length - errors.length, errors };
};

export const createEachRow = async (
  creates: Promise<unknown>[],
): Promise<number> => (await createEachRowDetailed(creates)).created;

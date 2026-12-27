/** How many requests a bulk action has in flight at once */
const BATCH_SIZE = 20;

/**
 * `Promise.allSettled` over `items.map(run)`, a batch at a time: a selection
 * can hold thousands of records.
 */
export const allSettledInBatches = async <Item, Result>(
  items: Item[],
  run: (item: Item) => Promise<Result>,
): Promise<PromiseSettledResult<Result>[]> => {
  const results: PromiseSettledResult<Result>[] = [];
  for (let start = 0; start < items.length; start += BATCH_SIZE) {
    const batch = items.slice(start, start + BATCH_SIZE);
    results.push(...(await Promise.allSettled(batch.map(run))));
  }
  return results;
};

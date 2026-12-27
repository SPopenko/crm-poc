import type { DataProvider, Identifier } from "ra-core";

/** How many ids one request carries */
const ID_BATCH_SIZE = 500;

const inBatches = (ids: Identifier[]): Identifier[][] =>
  Array.from({ length: Math.ceil(ids.length / ID_BATCH_SIZE) }, (_, index) =>
    ids.slice(index * ID_BATCH_SIZE, (index + 1) * ID_BATCH_SIZE),
  );

/**
 * `getMany` and `deleteMany` for any number of ids: a long list of them does
 * not fit in one URL, nor its rows in one response.
 */
export const batchedIdMethods = (
  dataProvider: DataProvider,
): Pick<DataProvider, "getMany" | "deleteMany"> => ({
  async getMany(resource, params) {
    const responses = await Promise.all(
      inBatches(params.ids).map((ids) =>
        dataProvider.getMany(resource, { ...params, ids }),
      ),
    );
    return { data: responses.flatMap(({ data }) => data) };
  },
  async deleteMany(resource, params) {
    const deleted = [];
    // one batch at a time, so that a failure stops the deletion
    for (const ids of inBatches(params.ids)) {
      const { data } = await dataProvider.deleteMany(resource, {
        ...params,
        ids,
      });
      deleted.push(...(data ?? []));
    }
    return { data: deleted };
  },
});

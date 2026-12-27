import chunk from "lodash/chunk";
import type { DataProvider } from "ra-core";

/** How many ids one request carries */
const ID_BATCH_SIZE = 500;

/**
 * `getMany` and `deleteMany` for any number of ids: a long list of them does
 * not fit in one URL, nor its rows in one response.
 */
export const batchedIdMethods = (
  dataProvider: DataProvider,
): Pick<DataProvider, "getMany" | "deleteMany"> => ({
  async getMany(resource, params) {
    const responses = await Promise.all(
      chunk(params.ids, ID_BATCH_SIZE).map((ids) =>
        dataProvider.getMany(resource, { ...params, ids }),
      ),
    );
    return { data: responses.flatMap(({ data }) => data) };
  },
  async deleteMany(resource, params) {
    const deleted = [];
    // one batch at a time, so that a failure stops the deletion
    for (const ids of chunk(params.ids, ID_BATCH_SIZE)) {
      const { data } = await dataProvider.deleteMany(resource, {
        ...params,
        ids,
      });
      deleted.push(...(data ?? []));
    }
    return { data: deleted };
  },
});

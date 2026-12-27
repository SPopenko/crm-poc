import type { DataProvider, GetListParams } from "ra-core";
import { toSearchWords } from "../../commons/searchWords";
import { transformFilter } from "./transformFilter";

function removeSummarySuffix(resource: string) {
  return resource.endsWith("_summary")
    ? resource.replace("_summary", "")
    : resource;
}

/**
 * FakeRest's `q` matches any word. Supabase requires them all, so a search of
 * several words reads the matches of each word and keeps the common ids.
 */
async function requireEveryWord(
  dataProvider: DataProvider,
  resource: string,
  params: GetListParams,
): Promise<GetListParams> {
  const { q, ...filter } = params.filter ?? {};
  if (typeof q !== "string") return params;
  const words = toSearchWords(q);
  if (words.length === 0) return { ...params, filter };
  if (words.length === 1) {
    return { ...params, filter: { ...filter, q: words[0] } };
  }
  const matches = await Promise.all(
    words.map(async (word) => {
      // the other filters apply here, so the common ids satisfy them too
      const { data } = await dataProvider.getList(resource, {
        ...params,
        filter: transformFilter({ ...filter, q: word }),
        pagination: { page: 1, perPage: Number.MAX_SAFE_INTEGER },
      });
      return new Set(data.map(({ id }) => id));
    }),
  );
  const ids = [...matches[0]].filter((id) => matches.every((m) => m.has(id)));
  // an `id@in` also becomes `id_eq_any`: the common ids already respect it
  const { "id@in": _ids, ...others } = filter;
  return { ...params, filter: { ...others, id_eq_any: ids } };
}

export function withSupabaseFilterAdapter<T extends DataProvider>(
  dataProvider: T,
): T {
  return {
    ...dataProvider,
    getOne(resource, params) {
      return dataProvider.getOne(removeSummarySuffix(resource), params);
    },
    async getList(resource, params) {
      const table = removeSummarySuffix(resource);
      const search = await requireEveryWord(dataProvider, table, params);
      return dataProvider.getList(table, {
        ...search,
        filter: transformFilter(search.filter),
      });
    },
    getMany(resource, params) {
      return dataProvider.getMany(removeSummarySuffix(resource), params);
    },
    getManyReference(resource, params) {
      return dataProvider.getManyReference(removeSummarySuffix(resource), {
        ...params,
        filter: transformFilter(params.filter),
      });
    },
    create(resource, params) {
      return dataProvider.create(removeSummarySuffix(resource), params);
    },
    delete(resource, params) {
      return dataProvider.delete(removeSummarySuffix(resource), params);
    },
    deleteMany(resource, params) {
      return dataProvider.deleteMany(removeSummarySuffix(resource), params);
    },
    update(resource, params) {
      return dataProvider.update(removeSummarySuffix(resource), params);
    },
    updateMany(resource, params) {
      return dataProvider.updateMany(removeSummarySuffix(resource), params);
    },
  };
}

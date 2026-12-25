import type { DataProvider, Identifier, RaRecord, SortPayload } from "ra-core";

/** The API returns at most this many rows per request */
const PAGE_SIZE = 1000;

export const getAllRecords = async <T extends RaRecord<Identifier>>(
  dataProvider: DataProvider,
  resource: string,
  filter: Record<string, unknown>,
  meta?: unknown,
): Promise<T[]> => {
  const records: T[] = [];
  let total = 0;
  do {
    const response = await dataProvider.getList<T>(resource, {
      filter,
      pagination: {
        page: records.length / PAGE_SIZE + 1,
        perPage: PAGE_SIZE,
      },
      // a unique key, so pages neither overlap nor skip rows
      sort: { field: "id", order: "ASC" },
      meta,
    });
    records.push(...response.data);
    total = response.total ?? records.length;
    if (response.data.length < PAGE_SIZE) break;
  } while (records.length < total);
  return records;
};

/** A sorted copy in the order a list shows: empty values last, ties as given */
export const sortRecords = <T extends RaRecord<Identifier>>(
  records: T[],
  { field, order }: SortPayload,
): T[] => {
  const direction = order === "DESC" ? -1 : 1;
  const collator = new Intl.Collator(undefined, { numeric: true });
  return [...records].sort((a, b) => {
    const left = a[field];
    const right = b[field];
    if (left == null || right == null) {
      return Number(left == null) - Number(right == null);
    }
    return direction * collator.compare(String(left), String(right));
  });
};

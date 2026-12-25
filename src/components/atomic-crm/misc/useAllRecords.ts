import { useQuery } from "@tanstack/react-query";
import {
  useDataProvider,
  type DataProvider,
  type Identifier,
  type RaRecord,
} from "ra-core";

/** The API returns at most this many rows per request */
const PAGE_SIZE = 1000;

export const getAllRecords = async <T extends RaRecord<Identifier>>(
  dataProvider: DataProvider,
  resource: string,
  filter: Record<string, unknown>,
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
    });
    records.push(...response.data);
    total = response.total ?? records.length;
    if (response.data.length < PAGE_SIZE) break;
  } while (records.length < total);
  return records;
};

/** getList for screens that must not cut a list short */
export const useAllRecords = <T extends RaRecord<Identifier>>(
  resource: string,
  filter: Record<string, unknown>,
  enabled = true,
) => {
  const dataProvider = useDataProvider();
  return useQuery({
    queryKey: [resource, "getAllRecords", filter],
    queryFn: () => getAllRecords<T>(dataProvider, resource, filter),
    enabled,
  });
};

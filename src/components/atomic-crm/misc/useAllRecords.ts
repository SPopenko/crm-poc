import { useQuery } from "@tanstack/react-query";
import { useDataProvider, type Identifier, type RaRecord } from "ra-core";
import { getAllRecords } from "@/lib/getAllRecords";

export { getAllRecords };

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

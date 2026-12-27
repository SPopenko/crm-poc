import type { MouseEvent } from "react";
import { useState } from "react";
import type { RaRecord, UseGetListOptions } from "ra-core";
import { Translate, useDataProvider, useListContext, useNotify } from "ra-core";
import { Button } from "@/components/ui/button";
import { getAllRecords, sortRecords } from "@/lib/getAllRecords";
import { cn } from "@/lib/utils";

/**
 * A button that selects all records (up to a limit) for the current list.
 *
 * In a list page it reads every matching record, page by page. Other contexts
 * with getData, such as a reference field, select what one request returns,
 * and those without it fall back to onSelectAll.
 *
 * To be used inside the <DataTable bulkActionsButtons> prop or in BulkActionsToolbar.
 *
 * @see {@link https://marmelab.com/shadcn-admin-kit/docs/selectallbutton/ SelectAllButton documentation}
 *
 * @example
 * import { BulkActionsToolbar, BulkDeleteButton, SelectAllButton } from '@/components/admin';
 *
 * const PostBulkActionsToolbar = () => (
 *   <BulkActionsToolbar>
 *     <SelectAllButton />
 *     <BulkDeleteButton />
 *   </BulkActionsToolbar>
 * );
 */
export const SelectAllButton = <RecordType extends RaRecord = RaRecord>({
  label = "ra.action.select_all",
  limit,
  queryOptions,
  className,
  onClick,
  ...props
}: SelectAllButtonProps<RecordType>) => {
  const [isSelected, setIsSelected] = useState(false);
  const listContext = useListContext<RecordType>();
  const {
    getData,
    onSelect,
    onSelectAll,
    resource,
    filter,
    filterValues,
    sort,
  } = listContext;
  const dataProvider = useDataProvider();
  const notify = useNotify();

  /**
   * The records of a list page, the only context with a permanent `filter`
   * property: a reference field also has getData, but its records need the
   * parent's id, so it keeps reading them itself.
   */
  const readRecords = async () => {
    if (!("filter" in listContext)) {
      return getData!({ maxResults: limit, meta: queryOptions?.meta });
    }
    // getData stops at one request, which the API caps
    const records = await getAllRecords<RecordType>(
      dataProvider,
      resource,
      { ...filterValues, ...filter },
      queryOptions?.meta,
    );
    return sortRecords(records, sort).slice(0, limit);
  };

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    if (getData) {
      try {
        const records = await readRecords();
        onSelect(records.map((record) => record.id));
      } catch (error) {
        console.error(error);
        notify("ra.notification.http_error", { type: "error" });
        return;
      }
    } else {
      onSelectAll({ limit, queryOptions });
    }
    onClick?.(event);
    setIsSelected(true);
  };

  if (isSelected) {
    return null;
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn("h-9", className)}
      onClick={handleClick}
      {...props}
    >
      <Translate i18nKey={label}>{label}</Translate>
    </Button>
  );
};

export type SelectAllButtonProps<RecordType extends RaRecord = RaRecord> = {
  label?: string;
  limit?: number;
  queryOptions?: UseGetListOptions<RecordType>;
} & React.ComponentPropsWithoutRef<"button">;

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
 * In a full list (one whose context has getData) it reads every matching record,
 * page by page, falling back to onSelectAll otherwise.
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
  const {
    getData,
    onSelect,
    onSelectAll,
    resource,
    filter,
    filterValues,
    sort,
  } = useListContext<RecordType>();
  const dataProvider = useDataProvider();
  const notify = useNotify();

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    if (getData) {
      // getData stops at one request, which the API caps
      try {
        const records = await getAllRecords<RecordType>(
          dataProvider,
          resource,
          { ...filterValues, ...filter },
          queryOptions?.meta,
        );
        onSelect(
          sortRecords(records, sort)
            .slice(0, limit)
            .map((record) => record.id),
        );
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

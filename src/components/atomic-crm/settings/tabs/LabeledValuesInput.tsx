import { ArrowDown, ArrowUp, Lock, Plus, Trash2 } from "lucide-react";
import { useDataProvider, useNotify, useTranslate } from "ra-core";
import { useMemo, useState } from "react";
import { useFieldArray } from "react-hook-form";
import { Confirm } from "@/components/admin/confirm";
import { TextInput } from "@/components/admin/text-input";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { ColorInput } from "./SettingsSection";
import {
  isLockedValue,
  validateLabel,
  VALUE_USAGE,
  type LabeledValueSource,
} from "./labeledValues";

const NEW_ITEM_COLOR = "#c4c4c4";

type Item = { id: string; value?: string; label: string; color?: string };

interface PendingDelete {
  index: number;
  label: string;
  count: number;
}

interface LabeledValuesInputProps {
  source: LabeledValueSource;
  withColor?: boolean;
}

/**
 * Edits a { value, label } list of the configuration: add, rename, reorder,
 * delete. A rename keeps the stored value, so records keep pointing at it.
 * Locked values can be renamed but not deleted. Deleting a value still used by
 * records asks for confirmation first; those records keep the old value.
 */
export const LabeledValuesInput = ({
  source,
  withColor = false,
}: LabeledValuesInputProps) => {
  const translate = useTranslate();
  const notify = useNotify();
  const dataProvider = useDataProvider();
  const { fields, append, remove, swap } = useFieldArray({ name: source });
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>();
  const [checking, setChecking] = useState(false);
  const items = fields as unknown as Item[];
  // A stable validator: a new function on every render makes every field re-register
  const validate = useMemo(() => validateLabel(source), [source]);
  const usage = VALUE_USAGE[source];

  const countUsage = async (value: string) => {
    const { total } = await dataProvider.getList(usage.resource, {
      filter: { [usage.field]: value },
      pagination: { page: 1, perPage: 1 },
      sort: { field: "id", order: "ASC" },
    });
    return total ?? 0;
  };

  const handleDelete = async (index: number) => {
    const item = items[index];
    // A value not saved yet cannot be used by any record
    if (!item.value) {
      remove(index);
      return;
    }
    setChecking(true);
    try {
      const count = await countUsage(item.value);
      if (count > 0) {
        setPendingDelete({ index, label: item.label, count });
      } else {
        remove(index);
      }
    } catch {
      notify("crm.settings.lists.usage_error", { type: "error" });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-2">
      <ul className="flex flex-col gap-2">
        {items.map((item, index) => {
          const locked = isLockedValue(source, item.value);
          return (
            <li key={item.id} className="flex items-start gap-1">
              <div className="flex flex-col">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={translate("crm.settings.lists.move_up")}
                  disabled={index === 0 || checking}
                  onClick={() => swap(index, index - 1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={translate("crm.settings.lists.move_down")}
                  disabled={index === items.length - 1 || checking}
                  onClick={() => swap(index, index + 1)}
                >
                  <ArrowDown />
                </Button>
              </div>
              <TextInput
                source={`${source}.${index}.label`}
                label={false}
                helperText={false}
                className="flex-1"
                validate={validate}
              />
              {withColor ? (
                <ColorInput source={`${source}.${index}.color`} />
              ) : null}
              {locked ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <span
                        className="inline-flex size-9 items-center justify-center text-muted-foreground"
                        aria-label={translate("crm.settings.lists.locked")}
                      />
                    }
                  >
                    <Lock className="size-4" />
                  </TooltipTrigger>
                  <TooltipContent>
                    {translate(`crm.settings.lists.locked_reason.${source}`)}
                  </TooltipContent>
                </Tooltip>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={translate("crm.settings.lists.delete", {
                    label: item.label,
                  })}
                  disabled={checking}
                  onClick={() => handleDelete(index)}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() =>
          append(
            withColor ? { label: "", color: NEW_ITEM_COLOR } : { label: "" },
          )
        }
      >
        <Plus />
        {translate("ra.action.add")}
      </Button>
      <Confirm
        isOpen={!!pendingDelete}
        title="crm.settings.lists.delete_used_title"
        content="crm.settings.lists.delete_used_content"
        translateOptions={{
          label: pendingDelete?.label ?? "",
          count: pendingDelete?.count ?? 0,
          noun: translate(usage.noun, {
            smart_count: pendingDelete?.count ?? 0,
          }).toLowerCase(),
        }}
        confirm="ra.action.delete"
        confirmColor="warning"
        onConfirm={() => {
          if (pendingDelete) remove(pendingDelete.index);
          setPendingDelete(undefined);
        }}
        onClose={() => setPendingDelete(undefined)}
      />
    </div>
  );
};

import { useCreate, useGetIdentity, useNotify } from "ra-core";
import { AutocompleteInput } from "@/components/admin/autocomplete-input";
import type { InputProps } from "ra-core";
import { useIsMobile } from "@/hooks/use-mobile";
import type { Popover as PopoverPrimitive } from "@base-ui/react/popover";

export const AutocompleteUnitInput = ({
  validate,
  label,
  modal,
}: Pick<InputProps, "validate" | "label"> &
  Pick<PopoverPrimitive.Root.Props, "modal">) => {
  const [create] = useCreate();
  const { identity } = useGetIdentity();
  const notify = useNotify();
  const handleCreateUnit = async (name?: string) => {
    if (!name) return;
    try {
      const newUnit = await create(
        "units",
        {
          data: {
            name,
            staff_id: identity?.id,
            created_at: new Date().toISOString(),
          },
        },
        { returnPromise: true },
      );
      return newUnit;
    } catch {
      notify("resources.units.autocomplete.create_error", {
        type: "error",
        messageArgs: {
          _: "An error occurred while creating the unit",
        },
      });
    }
  };
  const isMobile = useIsMobile();

  return (
    <AutocompleteInput
      label={label}
      optionText="name"
      helperText={false}
      onCreate={handleCreateUnit}
      createItemLabel="resources.units.autocomplete.create_item"
      createLabel="resources.units.autocomplete.create_label"
      validate={validate}
      modal={modal ?? isMobile}
    />
  );
};

import { ArrayInput } from "@/components/admin/array-input";
import { SimpleFormIterator } from "@/components/admin/simple-form-iterator";
import { TextInput } from "@/components/admin/text-input";

import { ColorInput } from "./SettingsSection";

/** Edits a { value, label } list of the configuration; values derive from labels on save */
export const LabeledValuesInput = ({
  source,
  withColor = false,
}: {
  source: string;
  withColor?: boolean;
}) => (
  <ArrayInput source={source} label={false} helperText={false}>
    {withColor ? (
      <SimpleFormIterator inline disableReordering disableClear>
        <TextInput source="label" label={false} className="flex-1" />
        <ColorInput source="color" />
      </SimpleFormIterator>
    ) : (
      <SimpleFormIterator disableReordering disableClear>
        <TextInput source="label" label={false} />
      </SimpleFormIterator>
    )}
  </ArrayInput>
);

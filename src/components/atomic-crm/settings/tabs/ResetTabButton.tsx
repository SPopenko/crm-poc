import { RotateCcw } from "lucide-react";
import { useTranslate } from "ra-core";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import { Confirm } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";

import type { ConfigurationContextValue } from "../../root/ConfigurationContext";
import { defaultConfiguration } from "../../root/defaultConfiguration";

type ConfigKey = keyof ConfigurationContextValue;

const LOGO_KEYS: ConfigKey[] = ["lightModeLogo", "darkModeLogo"];

/** The form value of a configuration default (logos are edited as { src }) */
const toFormValue = (key: ConfigKey) => {
  const value = defaultConfiguration[key];
  return LOGO_KEYS.includes(key) ? { src: value } : structuredClone(value);
};

/**
 * Puts the defaults back into this tab's fields, after confirmation. Like any
 * edit, nothing is stored until the settings are saved.
 */
export const ResetTabButton = ({
  keys,
  onReset,
}: {
  keys: ConfigKey[];
  /** Extra reset to run after the configuration keys, e.g. the pipeline stages */
  onReset?: () => void;
}) => {
  const translate = useTranslate();
  const { setValue } = useFormContext();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(true)}
      >
        <RotateCcw />
        {translate("crm.settings.reset_defaults")}
      </Button>
      <Confirm
        isOpen={isOpen}
        title="crm.settings.reset_tab_title"
        content="crm.settings.reset_tab_content"
        onConfirm={() => {
          keys.forEach((key) =>
            setValue(key, toFormValue(key), {
              shouldDirty: true,
              shouldValidate: true,
            }),
          );
          onReset?.();
          setIsOpen(false);
        }}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
};

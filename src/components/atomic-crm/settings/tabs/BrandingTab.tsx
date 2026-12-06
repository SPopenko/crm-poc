import { required, useTranslate } from "ra-core";
import { TextInput } from "@/components/admin/text-input";

import ImageEditorField from "../../misc/ImageEditorField";
import { ResetTabButton } from "./ResetTabButton";
import { SettingsSection } from "./SettingsSection";

/** Owned by E01 (settings building blocks) */
export const BrandingTab = () => {
  const translate = useTranslate();
  return (
    <SettingsSection
      title="crm.settings.sections.branding"
      actions={
        <ResetTabButton keys={["title", "lightModeLogo", "darkModeLogo"]} />
      }
    >
      <TextInput
        source="title"
        label="crm.settings.app_title"
        validate={required()}
      />
      <div className="flex gap-8">
        <div className="flex flex-col items-center gap-1">
          <p className="text-sm text-muted-foreground">
            {translate("crm.settings.light_mode_logo")}
          </p>
          <ImageEditorField
            source="lightModeLogo"
            width={100}
            height={100}
            linkPosition="bottom"
            backgroundImageColor="#f5f5f5"
          />
        </div>
        <div className="flex flex-col items-center gap-1">
          <p className="text-sm text-muted-foreground">
            {translate("crm.settings.dark_mode_logo")}
          </p>
          <ImageEditorField
            source="darkModeLogo"
            width={100}
            height={100}
            linkPosition="bottom"
            backgroundImageColor="#1a1a1a"
          />
        </div>
      </div>
    </SettingsSection>
  );
};

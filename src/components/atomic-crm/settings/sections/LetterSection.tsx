import { SettingsSection } from "../tabs/SettingsSection";

/**
 * Settings › Recommendation letter. Intentionally empty: story #69 (stage
 * dialogs and panel) fills this section with the letter template.
 */
export const LetterSection = () => (
  <SettingsSection title="crm.settings.sections.letter">
    <div data-testid="letter-settings" />
  </SettingsSection>
);

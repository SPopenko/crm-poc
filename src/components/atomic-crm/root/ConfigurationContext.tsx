import { useMemo } from "react";
import { useStore } from "ra-core";

import type { CandidateStatus, LabeledValue } from "../types";
import type { LetterTemplate } from "../letters/letterTemplate";
import { defaultConfiguration } from "./defaultConfiguration";

export const CONFIGURATION_STORE_KEY = "app.configuration";

export interface ConfigurationContextValue {
  unitSectors: LabeledValue[];
  /** Unit types (units.unit_type), edited in Settings */
  unitTypes: LabeledValue[];
  currency: string;
  /** Candidate statuses (candidates.status), with a colour */
  candidateStatuses: CandidateStatus[];
  candidateSources: LabeledValue[];
  /** Must keep the "position-filled" value, used by the vacancy-filled flow */
  rejectionReasons: LabeledValue[];
  /** Why a vacancy was closed (vacancies.closure_reason), edited in Settings */
  closureReasons: LabeledValue[];
  noteTypes: LabeledValue[];
  taskTypes: LabeledValue[];
  /** The one recommendation letter template (Settings > Recommendation letter) */
  letterTemplate: LetterTemplate;
  workplaces: LabeledValue[];
  employmentTypes: LabeledValue[];
  title: string;
  darkModeLogo: string;
  lightModeLogo: string;
}

export const useConfigurationContext = () => {
  const [config] = useStore<ConfigurationContextValue>(
    CONFIGURATION_STORE_KEY,
    defaultConfiguration,
  );
  // Merge with defaults so that missing fields in stored config
  // fall back to default values (e.g. when new settings are added)
  return useMemo(() => ({ ...defaultConfiguration, ...config }), [config]);
};

export const useConfigurationUpdater = () => {
  const [, setConfig] = useStore<ConfigurationContextValue>(
    CONFIGURATION_STORE_KEY,
  );
  return setConfig;
};

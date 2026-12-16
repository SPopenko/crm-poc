import { createContext } from "react";

import type { StageEditorHandle } from "../pipelines/StageSettingsEditor";

/**
 * Lets the stage editor hand the page a way to save, reset and validate its
 * draft, so the one Save / Cancel bar of Settings covers the stages too.
 */
export const StageEditorContext = createContext<
  (handle: StageEditorHandle | null) => void
>(() => undefined);

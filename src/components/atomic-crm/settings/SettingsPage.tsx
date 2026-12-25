import { Save, Undo2 } from "lucide-react";
import {
  EditBase,
  Form,
  useEditContext,
  useNotify,
  useTranslate,
} from "ra-core";
import { useCallback, useMemo, useRef, useState, type MouseEvent } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";

import {
  useConfigurationContext,
  useConfigurationUpdater,
  type ConfigurationContextValue,
} from "../root/ConfigurationContext";
import type { StageEditorHandle } from "../pipelines/StageSettingsEditor";
import { CandidatesSection } from "./sections/CandidatesSection";
import { LetterSection } from "./sections/LetterSection";
import { PipelineSection } from "./sections/PipelineSection";
import { RetentionSection } from "./sections/RetentionSection";
import { TagsSection } from "./sections/TagsSection";
import { TasksSection } from "./sections/TasksSection";
import { UnitsVacanciesSection } from "./sections/UnitsVacanciesSection";
import { StageEditorContext } from "./stageEditorContext";
import { normalizeLabeledValues } from "./tabs/labeledValues";
import { ResetTabButton } from "./tabs/ResetTabButton";

/**
 * Settings is one page: a side menu scrolls to its sections (v1.1 design,
 * Settings). The shared lists live in the configuration; the pipeline stages
 * live in their own tables and are saved by the same Save button.
 */
const SECTIONS = [
  {
    id: "pipeline",
    label: "crm.settings.sections.pipeline",
    component: PipelineSection,
  },
  {
    id: "candidates",
    label: "crm.settings.sections.candidates",
    component: CandidatesSection,
  },
  {
    id: "units-vacancies",
    label: "crm.settings.sections.units_vacancies",
    component: UnitsVacanciesSection,
  },
  {
    id: "tasks",
    label: "crm.settings.sections.tasks",
    component: TasksSection,
  },
  { id: "tags", label: "resources.tags.name", component: TagsSection },
  {
    id: "letter",
    label: "crm.settings.sections.letter",
    component: LetterSection,
  },
  {
    id: "retention",
    label: "crm.settings.sections.retention",
    component: RetentionSection,
  },
];

/** Configuration lists edited on this page, restored by "Reset to defaults" */
const RESET_KEYS = [
  "rejectionReasons",
  "candidateStatuses",
  "candidateSources",
  "unitTypes",
  "closureReasons",
  "taskTypes",
] as const;

const LABELED_VALUE_KEYS = [
  "companySectors",
  "unitTypes",
  "candidateStatuses",
  "candidateSources",
  "rejectionReasons",
  "closureReasons",
  "noteTypes",
  "taskTypes",
  "workplaces",
  "employmentTypes",
] as const;

const transformFormValues = (data: Record<string, any>) => ({
  config: {
    // Branding has no input here: keep what is stored
    title: data.title,
    lightModeLogo: data.lightModeLogo,
    darkModeLogo: data.darkModeLogo,
    currency: data.currency,
    letterTemplate: data.letterTemplate,
    ...Object.fromEntries(
      LABELED_VALUE_KEYS.map((key) => [key, normalizeLabeledValues(data[key])]),
    ),
  } as ConfigurationContextValue,
});

export const SettingsPage = () => {
  const updateConfiguration = useConfigurationUpdater();
  const notify = useNotify();

  return (
    <EditBase
      resource="configuration"
      id={1}
      mutationMode="pessimistic"
      redirect={false}
      transform={transformFormValues}
      mutationOptions={{
        onSuccess: (data: any) => {
          updateConfiguration(data.config);
          notify("crm.settings.saved");
        },
        onError: () => {
          notify("crm.settings.save_error", {
            type: "error",
          });
        },
      }}
    >
      <SettingsForm />
    </EditBase>
  );
};

SettingsPage.path = "/settings";

const SettingsForm = () => {
  const config = useConfigurationContext();
  const { isPending } = useEditContext();

  const defaultValues = useMemo(
    () => ({
      ...config,
      lightModeLogo: { src: config.lightModeLogo },
      darkModeLogo: { src: config.darkModeLogo },
    }),
    [config],
  );

  // Mount the form once the stored configuration is loaded, so that loading it
  // never resets edits already made
  if (isPending) return null;

  return (
    <Form defaultValues={defaultValues}>
      <SettingsFormFields />
    </Form>
  );
};

const SettingsFormFields = () => {
  const translate = useTranslate();
  const {
    reset,
    formState: { isDirty, isSubmitting },
  } = useFormContext();
  const stageEditor = useRef<StageEditorHandle | null>(null);
  const [areStagesDirty, setAreStagesDirty] = useState(false);
  const registerStageEditor = useCallback(
    (handle: StageEditorHandle | null) => {
      stageEditor.current = handle;
      setAreStagesDirty(handle?.isDirty ?? false);
    },
    [],
  );

  const onSave = (event: MouseEvent) => {
    const editor = stageEditor.current;
    if (!editor?.isDirty) return;
    if (editor.hasErrors) {
      // Show the stage errors and keep every edit unsaved
      event.preventDefault();
      void editor.save();
      return;
    }
    void editor.save();
  };

  return (
    <StageEditorContext.Provider value={registerStageEditor}>
      <div className="mt-4 pb-20">
        <h1 className="text-2xl font-semibold mb-4">
          {translate("crm.settings.title")}
        </h1>
        <div className="flex items-start gap-8">
          <nav
            aria-label={translate("crm.settings.title")}
            className="sticky top-4 hidden w-48 shrink-0 flex-col gap-1 md:flex"
          >
            {SECTIONS.map(({ id, label }) => (
              <a
                key={id}
                href={`#settings-${id}`}
                onClick={(event) => {
                  // The app routes with the hash, so scroll instead of navigating
                  event.preventDefault();
                  document
                    .getElementById(`settings-${id}`)
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="rounded-md px-2 py-1 text-sm hover:bg-accent"
              >
                {translate(label, { smart_count: 2 })}
              </a>
            ))}
          </nav>
          <div className="min-w-0 max-w-3xl flex-1 space-y-4">
            {SECTIONS.map(({ id, label, component: Component }) => (
              <section
                key={id}
                id={`settings-${id}`}
                aria-label={translate(label, { smart_count: 2 })}
                className="scroll-mt-4"
              >
                <Component />
              </section>
            ))}
          </div>
        </div>

        {/* Sticky save bar */}
        <div className="fixed bottom-0 left-0 right-0 border-t bg-background p-4">
          <div className="max-w-screen-xl mx-auto flex items-center gap-2 px-4">
            <ResetTabButton keys={[...RESET_KEYS]} />
            <div className="flex-1" />
            <Button
              type="button"
              variant="outline"
              disabled={(!isDirty && !areStagesDirty) || isSubmitting}
              onClick={() => {
                reset();
                stageEditor.current?.reset();
              }}
            >
              <Undo2 className="h-4 w-4 mr-1" />
              {translate("ra.action.cancel")}
            </Button>
            <Button type="submit" disabled={isSubmitting} onClick={onSave}>
              <Save className="h-4 w-4 mr-1" />
              {isSubmitting
                ? translate("crm.settings.saving")
                : translate("ra.action.save")}
            </Button>
          </div>
        </div>
      </div>
    </StageEditorContext.Provider>
  );
};

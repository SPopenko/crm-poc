import { Save, Undo2 } from "lucide-react";
import {
  Form,
  ResourceContextProvider,
  useCanAccess,
  useRequireAccess,
  useTranslate,
} from "ra-core";
import {
  useCallback,
  useRef,
  useState,
  type MouseEvent,
  type RefObject,
} from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";

import type { ConfigurationRecord } from "../providers/commons/configurationRecord";
import type { StageEditorHandle } from "../pipelines/StageSettingsEditor";
import { CandidatesSection } from "./sections/CandidatesSection";
import { LetterSection } from "./sections/LetterSection";
import { PipelineSection } from "./sections/PipelineSection";
import { RetentionSection } from "./sections/RetentionSection";
import { TagsSection } from "./sections/TagsSection";
import { TasksSection } from "./sections/TasksSection";
import { UnitsVacanciesSection } from "./sections/UnitsVacanciesSection";
import { StageEditorContext } from "./stageEditorContext";
import { ResetTabButton } from "./tabs/ResetTabButton";
import {
  useAdoptWhenClean,
  useConfigurationRecord,
  useConfigurationSnapshot,
  type ConfigurationSnapshot,
} from "./useConfigurationSnapshot";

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

/** Administrators only: nothing is read or mounted before that is known */
export const SettingsPage = () => {
  const params = { resource: "configuration", action: "edit" };
  // redirects a user without access; the check below keeps the page unmounted
  useRequireAccess(params);
  const { canAccess } = useCanAccess(params);
  return canAccess ? <SettingsRecord /> : null;
};

const SettingsRecord = () => {
  const { record, reload } = useConfigurationRecord();
  // Mount the form once the stored configuration is read
  if (!record) return null;
  return (
    <ResourceContextProvider value="configuration">
      <SettingsForm record={record} reload={reload} />
    </ResourceContextProvider>
  );
};

const SettingsForm = ({
  record,
  reload,
}: ReturnType<typeof useConfigurationRecord> & {
  record: ConfigurationRecord;
}) => {
  const { snapshot, adopt, save, areStagesSaved } = useConfigurationSnapshot(
    record,
    reload,
  );

  return (
    <Form defaultValues={snapshot.values} onSubmit={save}>
      <SettingsFormFields
        snapshot={snapshot}
        record={record}
        adopt={adopt}
        areStagesSaved={areStagesSaved}
      />
    </Form>
  );
};

const SettingsFormFields = ({
  snapshot,
  record,
  adopt,
  areStagesSaved,
}: {
  snapshot: ConfigurationSnapshot;
  record: ConfigurationRecord;
  adopt: (record: ConfigurationRecord) => void;
  areStagesSaved: RefObject<boolean>;
}) => {
  const translate = useTranslate();
  const {
    reset,
    formState: { isDirty, isSubmitting },
  } = useFormContext();
  useAdoptWhenClean({ snapshot, record, adopt, isDirty, reset });
  const stageEditor = useRef<StageEditorHandle | null>(null);
  const [areStagesDirty, setAreStagesDirty] = useState(false);
  const [isSavingStages, setIsSavingStages] = useState(false);
  const registerStageEditor = useCallback(
    (handle: StageEditorHandle | null) => {
      stageEditor.current = handle;
      setAreStagesDirty(handle?.isDirty ?? false);
      setIsSavingStages(handle?.isSaving ?? false);
    },
    [],
  );

  const onSave = (event: MouseEvent<HTMLButtonElement>) => {
    const editor = stageEditor.current;
    areStagesSaved.current = false;
    if (!editor?.isDirty) return;
    if (editor.hasErrors) {
      // Show the stage errors and keep every edit unsaved
      event.preventDefault();
      void editor.save();
      return;
    }
    areStagesSaved.current = true;
    // Submit first: saving the stages disables this button, and a disabled
    // button no longer submits its form
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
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
              disabled={
                (!isDirty && !areStagesDirty) || isSubmitting || isSavingStages
              }
              onClick={() => {
                reset();
                stageEditor.current?.reset();
              }}
            >
              <Undo2 className="h-4 w-4 mr-1" />
              {translate("ra.action.cancel")}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || isSavingStages}
              onClick={onSave}
            >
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

import { RotateCcw, Save } from "lucide-react";
import { EditBase, Form, useNotify, useTranslate } from "ra-core";
import { useMemo, useState } from "react";
import { useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toSlug } from "@/lib/toSlug";

import {
  useConfigurationContext,
  useConfigurationUpdater,
  type ConfigurationContextValue,
} from "../root/ConfigurationContext";
import { defaultConfiguration } from "../root/defaultConfiguration";
import { ActivityTab } from "./tabs/ActivityTab";
import { BrandingTab } from "./tabs/BrandingTab";
import { CandidatesTab } from "./tabs/CandidatesTab";
import { ClientsPlacementsTab } from "./tabs/ClientsPlacementsTab";
import { JobTypesTab } from "./tabs/JobTypesTab";
import { PipelinesTab } from "./tabs/PipelinesTab";
import { TagsTab } from "./tabs/TagsTab";

/**
 * Settings tabs. Each tab is its own file under ./tabs, owned by one feature
 * epic (docs/backlog/README.md): E01 Branding, Candidates, Activity,
 * Clients & placements and Tags; E02 Pipelines and Job types.
 */
const TABS = [
  {
    id: "branding",
    label: "crm.settings.sections.branding",
    component: BrandingTab,
  },
  {
    id: "pipelines",
    label: "resources.pipelines.name",
    component: PipelinesTab,
  },
  {
    id: "job-types",
    label: "resources.job_types.name",
    component: JobTypesTab,
  },
  {
    id: "candidates",
    label: "crm.settings.sections.candidates",
    component: CandidatesTab,
  },
  {
    id: "activity",
    label: "crm.settings.sections.activity",
    component: ActivityTab,
  },
  {
    id: "clients-placements",
    label: "crm.settings.sections.clients_placements",
    component: ClientsPlacementsTab,
  },
  { id: "tags", label: "resources.tags.name", component: TagsTab },
];

/** Ensure every item in a { value, label } array has a value (slug from label). */
const ensureValues = (items: { value?: string; label: string }[] | undefined) =>
  items?.map((item) => ({ ...item, value: item.value || toSlug(item.label) }));

const LABELED_VALUE_KEYS = [
  "companySectors",
  "candidateStatuses",
  "candidateSources",
  "rejectionReasons",
  "noteTypes",
  "taskTypes",
  "workplaces",
  "employmentTypes",
] as const;

const transformFormValues = (data: Record<string, any>) => ({
  config: {
    title: data.title,
    lightModeLogo: data.lightModeLogo,
    darkModeLogo: data.darkModeLogo,
    currency: data.currency,
    defaultFeePercent: Number(data.defaultFeePercent),
    guaranteeDays: Number(data.guaranteeDays),
    ...Object.fromEntries(
      LABELED_VALUE_KEYS.map((key) => [key, ensureValues(data[key])]),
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

  const defaultValues = useMemo(
    () => ({
      ...config,
      lightModeLogo: { src: config.lightModeLogo },
      darkModeLogo: { src: config.darkModeLogo },
    }),
    [config],
  );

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
    formState: { isSubmitting },
  } = useFormContext();
  const [tab, setTab] = useState(TABS[0].id);

  return (
    <div className="mt-4 pb-20">
      <h1 className="text-2xl font-semibold mb-4">
        {translate("crm.settings.title")}
      </h1>
      <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
        <TabsList className="flex-wrap h-auto">
          {TABS.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {translate(label, { smart_count: 2 })}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map(({ id, component: Component }) => (
          <TabsContent key={id} value={id} keepMounted className="max-w-3xl">
            <Component />
          </TabsContent>
        ))}
      </Tabs>

      {/* Sticky save button */}
      <div className="fixed bottom-0 left-0 right-0 border-t bg-background p-4">
        <div className="max-w-screen-xl mx-auto flex gap-8 px-4">
          <div className="flex-1 min-w-0 max-w-3xl flex justify-between">
            <Button
              type="button"
              variant="ghost"
              onClick={() =>
                reset({
                  ...defaultConfiguration,
                  lightModeLogo: {
                    src: defaultConfiguration.lightModeLogo,
                  },
                  darkModeLogo: { src: defaultConfiguration.darkModeLogo },
                })
              }
            >
              <RotateCcw className="h-4 w-4 mr-1" />
              {translate("crm.settings.reset_defaults")}
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => window.history.back()}
              >
                {translate("ra.action.cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                <Save className="h-4 w-4 mr-1" />
                {isSubmitting
                  ? translate("crm.settings.saving")
                  : translate("ra.action.save")}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

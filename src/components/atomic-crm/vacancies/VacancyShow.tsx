import { ShowBase, useShowContext, useTranslate } from "ra-core";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ApplicationSheet } from "../applications/ApplicationSheet";
import { useOpenApplicationParam } from "../applications/useOpenApplicationParam";
import type { VacancySummary } from "../types";
import { VacancyDetails } from "./VacancyDetails";
import { VacancyHeader } from "./VacancyHeader";
import { useVacancyPermissions } from "./useVacancyPermissions";
import { VacancyPipelineBoard } from "./pipeline/VacancyPipelineBoard";

/**
 * Vacancy page shell. Its slots belong to feature epics: VacancyHeader and VacancyDetails
 * (E04), VacancyPipelineBoard (E05, vacancies/pipeline/), ApplicationSheet (E06). Reads
 * the vacancies_summary view, which adds the unit and counts.
 */
export const VacancyShow = () => (
  <ShowBase resource="vacancies_summary">
    <VacancyShowContent />
  </ShowBase>
);

const VacancyShowContent = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<VacancySummary>();
  const [openApplicationId, setOpenApplicationId] = useOpenApplicationParam();
  const permissions = useVacancyPermissions(record ?? { status: "active" });
  if (isPending || !record) return null;
  return (
    <div className="mt-2 space-y-4">
      <VacancyHeader />
      {record.status === "active" && !permissions.canWork ? (
        <p
          role="note"
          className="rounded-md border border-orange-200 bg-orange-50 px-3 py-1.5 text-sm text-orange-800"
        >
          {translate(
            permissions.isUnassigned
              ? "resources.vacancies.read_only.unassigned"
              : "resources.vacancies.read_only.other_recruiter",
            {
              _: permissions.isUnassigned
                ? "Unassigned: the pipeline is read-only until a recruiter takes this vacancy. The one who takes it moves its candidates."
                : "The pipeline is read-only: only the recruiter who works this vacancy (or an administrator) moves its candidates.",
            },
          )}
        </p>
      ) : null}
      <Tabs defaultValue="pipeline">
        <TabsList>
          <TabsTrigger value="pipeline">
            {translate("resources.vacancies.tabs.pipeline")}
          </TabsTrigger>
          <TabsTrigger value="details">
            {translate("resources.vacancies.tabs.details")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pipeline" className="pt-2">
          <VacancyPipelineBoard onOpenApplication={setOpenApplicationId} />
        </TabsContent>
        <TabsContent value="details" className="pt-2">
          <VacancyDetails />
        </TabsContent>
      </Tabs>
      <ApplicationSheet
        applicationId={openApplicationId}
        vacancy={record}
        onClose={() => setOpenApplicationId(null)}
      />
    </div>
  );
};

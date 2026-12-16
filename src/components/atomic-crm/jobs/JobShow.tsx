import { ShowBase, useShowContext, useTranslate } from "ra-core";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ApplicationSheet } from "../applications/ApplicationSheet";
import { useOpenApplicationParam } from "../applications/useOpenApplicationParam";
import type { JobSummary } from "../types";
import { JobDetails } from "./JobDetails";
import { JobHeader } from "./JobHeader";
import { useVacancyPermissions } from "./useVacancyPermissions";
import { JobPipelineBoard } from "./pipeline/JobPipelineBoard";

/**
 * Job page shell. Its slots belong to feature epics: JobHeader and JobDetails
 * (E04), JobPipelineBoard (E05, jobs/pipeline/), ApplicationSheet (E06). Reads
 * the jobs_summary view, which adds client, counts and the effective fee.
 */
export const JobShow = () => (
  <ShowBase resource="jobs_summary">
    <JobShowContent />
  </ShowBase>
);

const JobShowContent = () => {
  const translate = useTranslate();
  const { record, isPending } = useShowContext<JobSummary>();
  const [openApplicationId, setOpenApplicationId] = useOpenApplicationParam();
  const permissions = useVacancyPermissions(record ?? { status: "active" });
  if (isPending || !record) return null;
  return (
    <div className="mt-2 space-y-4">
      <JobHeader />
      {record.status === "active" && !permissions.canWork ? (
        <p
          role="note"
          className="rounded-md border border-orange-200 bg-orange-50 px-3 py-1.5 text-sm text-orange-800"
        >
          {translate(
            permissions.isUnassigned
              ? "resources.jobs.read_only.unassigned"
              : "resources.jobs.read_only.other_recruiter",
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
            {translate("resources.jobs.tabs.pipeline")}
          </TabsTrigger>
          <TabsTrigger value="details">
            {translate("resources.jobs.tabs.details")}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="pipeline" className="pt-2">
          <JobPipelineBoard onOpenApplication={setOpenApplicationId} />
        </TabsContent>
        <TabsContent value="details" className="pt-2">
          <JobDetails />
        </TabsContent>
      </Tabs>
      <ApplicationSheet
        applicationId={openApplicationId}
        job={record}
        onClose={() => setOpenApplicationId(null)}
      />
    </div>
  );
};

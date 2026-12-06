import { useState } from "react";
import { useSearchParams } from "react-router";
import type { Identifier } from "ra-core";
import { ShowBase, useShowContext, useTranslate } from "ra-core";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ApplicationSheet } from "../applications/ApplicationSheet";
import type { JobSummary } from "../types";
import { JobDetails } from "./JobDetails";
import { JobHeader } from "./JobHeader";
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
  // ?application=<id> (links from the dashboard) opens that application's panel
  const [searchParams] = useSearchParams();
  const [openApplicationId, setOpenApplicationId] = useState<Identifier | null>(
    () => parseApplicationParam(searchParams.get("application")),
  );
  if (isPending || !record) return null;
  return (
    <div className="mt-2 space-y-4">
      <JobHeader />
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
          <Card>
            <CardContent>
              <JobDetails />
            </CardContent>
          </Card>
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

const parseApplicationParam = (value: string | null): Identifier | null => {
  if (!value) return null;
  return /^\d+$/.test(value) ? Number(value) : value;
};

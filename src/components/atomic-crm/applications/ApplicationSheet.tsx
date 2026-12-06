import type { Identifier } from "ra-core";
import { useGetOne, useTranslate } from "ra-core";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import type { ApplicationSummary, Job } from "../types";
import { ApplicationOfferSection } from "./ApplicationOfferSection";
import { ApplicationPlacementSection } from "./ApplicationPlacementSection";
import { ApplicationStageSelect } from "./ApplicationStageSelect";

/**
 * Slot owned by E06 (application story): the application panel opened from a
 * board card. This stub shows the candidate, the stage select and the E07
 * offer/placement slots.
 */
export const ApplicationSheet = ({
  applicationId,
  job,
  onClose,
}: {
  applicationId: Identifier | null;
  job: Pick<Job, "id" | "pipeline_id">;
  onClose: () => void;
}) => {
  const translate = useTranslate();
  const { data: application } = useGetOne<ApplicationSummary>(
    "applications_summary",
    { id: applicationId! },
    { enabled: applicationId != null },
  );
  return (
    <Sheet
      open={applicationId != null}
      onOpenChange={(open) => !open && onClose()}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>
            {application
              ? [application.first_name, application.last_name]
                  .filter(Boolean)
                  .join(" ")
              : ""}
          </SheetTitle>
        </SheetHeader>
        {application ? (
          <div className="space-y-4 px-4 text-sm">
            <div>
              <div className="text-muted-foreground">
                {translate("resources.applications.fields.stage_id")}
              </div>
              <ApplicationStageSelect
                application={application}
                pipelineId={job.pipeline_id}
              />
            </div>
            {application.submitted_at ? (
              <div className="text-muted-foreground">
                {translate("resources.applications.submitted_on", {
                  date: new Date(application.submitted_at).toLocaleDateString(),
                })}
              </div>
            ) : null}
            <ApplicationOfferSection application={application} />
            <ApplicationPlacementSection application={application} />
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
};

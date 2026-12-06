import { useState } from "react";
import type { Identifier } from "ra-core";
import { useDelete, useGetList, useGetOne, useNotify } from "ra-core";
import { Trash2 } from "lucide-react";
import { Confirm } from "@/components/admin/confirm";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import type { ApplicationSummary, Job, PipelineStage } from "../types";
import { ApplicationHistory } from "./ApplicationHistory";
import { ApplicationInterviews } from "./ApplicationInterviews";
import { ApplicationNotes } from "./ApplicationNotes";
import { ApplicationOfferSection } from "./ApplicationOfferSection";
import { ApplicationPanelHeader } from "./ApplicationPanelHeader";
import { ApplicationPlacementSection } from "./ApplicationPlacementSection";
import { ApplicationStageSection } from "./ApplicationStageSection";
import { candidateName } from "./dialogs/candidateName";
import { useApplicationTranslate } from "./useApplicationTranslate";

/**
 * The application panel (E06, screens.md § Application panel): a right sheet
 * over the job board with everything about this candidate in this job. The
 * job page keeps the open application in the URL (`?application=id`).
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
  const t = useApplicationTranslate();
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
      <SheetContent className="w-full overflow-y-auto sm:max-w-[520px]">
        <SheetHeader>
          <SheetTitle className="sr-only">{t("panel_title")}</SheetTitle>
          <SheetDescription className="sr-only">
            {application?.job_title ?? ""}
          </SheetDescription>
          {application ? (
            <ApplicationPanelHeader application={application} />
          ) : null}
        </SheetHeader>
        {application ? (
          <ApplicationPanelBody
            application={application}
            pipelineId={job.pipeline_id}
            onRemoved={onClose}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  );
};

const ApplicationPanelBody = ({
  application,
  pipelineId,
  onRemoved,
}: {
  application: ApplicationSummary;
  pipelineId: Job["pipeline_id"];
  onRemoved: () => void;
}) => {
  const { data: stages = [] } = useGetList<PipelineStage>("pipeline_stages", {
    filter: { pipeline_id: pipelineId },
    pagination: { page: 1, perPage: 100 },
    sort: { field: "position", order: "ASC" },
  });
  return (
    <div className="space-y-5 px-4 pb-6 text-sm">
      <ApplicationStageSection
        application={application}
        stages={stages}
        pipelineId={pipelineId}
      />
      <Separator />
      <ApplicationInterviews application={application} stages={stages} />
      <ApplicationOfferSection application={application} stages={stages} />
      <ApplicationPlacementSection application={application} />
      <Separator />
      <ApplicationHistory application={application} stages={stages} />
      <Separator />
      <ApplicationNotes application={application} />
      <Separator />
      <RemoveFromPipelineButton
        application={application}
        onRemoved={onRemoved}
      />
    </div>
  );
};

const RemoveFromPipelineButton = ({
  application,
  onRemoved,
}: {
  application: ApplicationSummary;
  onRemoved: () => void;
}) => {
  const t = useApplicationTranslate();
  const notify = useNotify();
  const [isOpen, setIsOpen] = useState(false);
  const [deleteOne, { isPending }] = useDelete();
  const handleConfirm = () =>
    deleteOne(
      "applications",
      { id: application.id, previousData: application },
      {
        onSuccess: () => {
          setIsOpen(false);
          notify(t("removed"), { type: "info" });
          onRemoved();
        },
        onError: (error: unknown) =>
          notify(
            error instanceof Error
              ? error.message
              : "ra.notification.http_error",
            { type: "error" },
          ),
      },
    );
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="text-destructive"
        onClick={() => setIsOpen(true)}
      >
        <Trash2 className="h-4 w-4" />
        {t("remove")}
      </Button>
      <Confirm
        isOpen={isOpen}
        loading={isPending}
        title={t("remove_title", { name: candidateName(application) })}
        content={t("remove_content")}
        confirm={t("remove")}
        confirmColor="warning"
        onConfirm={handleConfirm}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
};

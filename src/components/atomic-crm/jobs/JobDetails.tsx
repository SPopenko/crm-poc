import { useRecordContext, useTranslate } from "ra-core";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

import type { JobSummary } from "../types";

/** Details tab: skills and description of the vacancy */
export const JobDetails = () => {
  const translate = useTranslate();
  const job = useRecordContext<JobSummary>();
  if (!job) return null;
  return (
    <Card>
      <CardContent className="flex flex-col gap-5 text-sm">
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">
            {translate("resources.jobs.fields.skills")}
          </h2>
          {job.skills?.length ? (
            <div className="flex flex-wrap gap-2">
              {job.skills.map((skill) => (
                <Badge key={skill} variant="secondary">
                  {skill}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">—</p>
          )}
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">
            {translate("resources.jobs.fields.description")}
          </h2>
          {job.description ? (
            <p className="whitespace-pre-line leading-6">{job.description}</p>
          ) : (
            <p className="text-muted-foreground">
              {translate("resources.jobs.details.no_description", {
                _: "No description yet",
              })}
            </p>
          )}
          {job.is_public && job.status === "active" ? (
            <p className="text-xs text-muted-foreground">
              {translate("resources.jobs.details.public_note", {
                _: "Shown on the public form and in the read-only API while the vacancy is Active.",
              })}
            </p>
          ) : null}
        </section>
      </CardContent>
    </Card>
  );
};

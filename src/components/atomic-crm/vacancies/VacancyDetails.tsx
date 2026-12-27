import { useRecordContext, useTranslate } from "ra-core";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

import type { VacancySummary } from "../types";

/** Details tab: skills and description of the vacancy */
export const VacancyDetails = () => {
  const translate = useTranslate();
  const vacancy = useRecordContext<VacancySummary>();
  if (!vacancy) return null;
  return (
    <Card>
      <CardContent className="flex flex-col gap-5 text-sm">
        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">
            {translate("resources.vacancies.fields.skills")}
          </h2>
          {vacancy.skills?.length ? (
            <div className="flex flex-wrap gap-2">
              {vacancy.skills.map((skill) => (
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
            {translate("resources.vacancies.fields.description")}
          </h2>
          {vacancy.description ? (
            <p className="whitespace-pre-line leading-6">
              {vacancy.description}
            </p>
          ) : (
            <p className="text-muted-foreground">
              {translate("resources.vacancies.details.no_description", {
                _: "No description yet",
              })}
            </p>
          )}
          {vacancy.is_public && vacancy.status === "active" ? (
            <p className="text-xs text-muted-foreground">
              {translate("resources.vacancies.details.public_note", {
                _: "Shown on the public form and in the read-only API while the vacancy is Active.",
              })}
            </p>
          ) : null}
        </section>
      </CardContent>
    </Card>
  );
};

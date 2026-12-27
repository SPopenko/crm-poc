import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { CheckCircle, Circle } from "lucide-react";
import type { Identifier } from "ra-core";
import { useTranslate } from "ra-core";
import { Link } from "react-router";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { DataImportButton } from "../dataImport/DataImportButton";
import useAppBarHeight from "../misc/useAppBarHeight";

interface Step {
  key: string;
  title: string;
  hint: string;
  label: string;
  to: string;
  isDone: boolean;
  isEnabled: boolean;
}

/**
 * Empty state of the dashboard for a new account: Add a unit → Open a vacancy →
 * Add candidates. Shown while the account has no vacancy and no candidate.
 */
export const DashboardStepper = ({
  hasUnit,
  firstVacancyId,
}: {
  hasUnit: boolean;
  firstVacancyId?: Identifier;
}) => {
  const translate = useTranslate();
  const appbarHeight = useAppBarHeight();
  const isMobile = useIsMobile();
  const hasVacancy = firstVacancyId != null;
  const steps: Step[] = [
    {
      key: "unit",
      title: translate("crm.dashboard.stepper.unit", {
        _: "Add your first unit",
      }),
      hint: translate("crm.dashboard.stepper.unit_hint", {
        _: "The unit you recruit for",
      }),
      label: translate("crm.dashboard.stepper.unit_action", {
        _: "Add a unit",
      }),
      to: "/units/create",
      isDone: hasUnit,
      isEnabled: true,
    },
    {
      key: "vacancy",
      title: translate("crm.dashboard.stepper.vacancy", {
        _: "Open a vacancy",
      }),
      hint: translate("crm.dashboard.stepper.vacancy_hint", {
        _: "A position the unit asked you to fill",
      }),
      label: translate("crm.dashboard.stepper.vacancy_action", {
        _: "Open a vacancy",
      }),
      to: "/vacancies",
      isDone: hasVacancy,
      isEnabled: hasUnit,
    },
    {
      key: "candidates",
      title: translate("crm.dashboard.stepper.candidates", {
        _: "Add candidates",
      }),
      hint: translate("crm.dashboard.stepper.candidates_hint", {
        _: "Add candidates to the vacancy from its page",
      }),
      // not "Add candidates": the nav "Candidates" link must stay unambiguous
      label: translate("crm.dashboard.stepper.candidates_action", {
        _: "Go to the vacancy",
      }),
      to: hasVacancy ? `/vacancies/${firstVacancyId}/show` : "/vacancies",
      isDone: false,
      isEnabled: hasVacancy,
    },
  ];
  const doneCount = steps.filter((step) => step.isDone).length;

  return (
    <div
      className="flex justify-center items-center"
      style={{
        height: isMobile ? undefined : `calc(100dvh - ${appbarHeight}px)`,
      }}
    >
      <Card className="w-full max-w-[600px]">
        <CardContent className="px-6">
          <div className="flex flex-wrap items-center justify-between gap-y-4 mb-8">
            <div className="flex items-center gap-4">
              <h3 className="text-lg font-bold">
                {translate("crm.dashboard.stepper.whats_next", {
                  _: "What's next?",
                })}
              </h3>
              <DataImportButton />
            </div>
            <div className="w-[150px]">
              <Progress value={(doneCount / 3) * 100} className="mb-2" />
              <div className="text-right text-sm">
                {translate("crm.dashboard.stepper.progress", {
                  _: `${doneCount}/3 done`,
                  step: doneCount,
                })}
              </div>
            </div>
          </div>
          <ol className="flex flex-col gap-10">
            {steps.map((step) => (
              <li key={step.key} className="flex gap-8 items-start">
                {step.isDone ? (
                  <CheckCircle className="text-green-600 w-5 h-5 mt-1 shrink-0" />
                ) : (
                  <Circle className="text-muted-foreground w-5 h-5 mt-1 shrink-0" />
                )}
                <div className="flex flex-col gap-3">
                  <h4 className="font-bold">{step.title}</h4>
                  <p className="text-sm text-muted-foreground">{step.hint}</p>
                  {step.isDone ? null : (
                    <Link
                      to={step.to}
                      aria-disabled={!step.isEnabled || undefined}
                      tabIndex={step.isEnabled ? undefined : -1}
                      className={buttonVariants({
                        className: cn(
                          "w-fit",
                          !step.isEnabled && "pointer-events-none opacity-50",
                        ),
                      })}
                    >
                      {step.label}
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
};

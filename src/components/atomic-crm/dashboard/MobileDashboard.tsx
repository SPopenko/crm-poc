import { useTimeout } from "ra-core";
import { Skeleton } from "@/components/ui/skeleton";

import { LoadError } from "../misc/LoadError";
import { DashboardActivityLog } from "./DashboardActivityLog";
import { DashboardScopeToggle } from "./DashboardHeader";
import { DashboardStepper } from "./DashboardStepper";
import { OpenVacancies } from "./OpenVacancies";
import { PipelineHealth } from "./PipelineHealth";
import { RecentRecommendations } from "./RecentRecommendations";
import { TasksList } from "./TasksList";
import { UpcomingInterviews } from "./UpcomingInterviews";
import { useDashboardOnboarding } from "./useDashboardOnboarding";
import MobileHeader from "../layout/MobileHeader";
import { MobileContent } from "../layout/MobileContent";
import { useConfigurationContext } from "../root/ConfigurationContext";

const Wrapper = ({ children }: { children: React.ReactNode }) => {
  const { darkModeLogo, lightModeLogo, title } = useConfigurationContext();
  return (
    <>
      <MobileHeader>
        <div className="flex items-center gap-2 text-secondary-foreground no-underline py-3">
          <img
            className="[.light_&]:hidden h-6"
            src={darkModeLogo}
            alt={title}
          />
          <img
            className="[.dark_&]:hidden h-6"
            src={lightModeLogo}
            alt={title}
          />
          <h1 className="text-xl font-semibold">{title}</h1>
        </div>
      </MobileHeader>
      <MobileContent>{children}</MobileContent>
    </>
  );
};

const Loading = () => (
  <Wrapper>
    <Skeleton className="h-4 w-3/4 mb-4" />
    <Skeleton className="h-4 w-full mb-2" />
    <Skeleton className="h-4 w-full mb-2" />
    <Skeleton className="h-4 w-full mb-2" />
    <Skeleton className="h-4 w-full mb-2" />
  </Wrapper>
);

export const MobileDashboard = () => {
  const { isPending, isUnknown, retry, isNewAccount, hasUnit, firstVacancyId } =
    useDashboardOnboarding();
  const oneSecondHasPassed = useTimeout(1000);

  if (isPending) {
    return oneSecondHasPassed ? <Loading /> : null;
  }

  if (isUnknown) {
    return (
      <Wrapper>
        <LoadError onRetry={retry} />
      </Wrapper>
    );
  }

  if (isNewAccount) {
    return (
      <Wrapper>
        <DashboardStepper hasUnit={hasUnit} firstVacancyId={firstVacancyId} />
      </Wrapper>
    );
  }

  // Mobile shows what a recruiter needs on the go first: interviews and tasks
  return (
    <Wrapper>
      <div className="flex flex-col gap-6 mt-1">
        <DashboardScopeToggle />
        <UpcomingInterviews />
        <TasksList />
        <PipelineHealth />
        <OpenVacancies />
        <RecentRecommendations />
        <DashboardActivityLog />
      </div>
    </Wrapper>
  );
};

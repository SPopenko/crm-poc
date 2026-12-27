import { config } from "../root/config";
import { DashboardActivityLog } from "./DashboardActivityLog";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardStepper } from "./DashboardStepper";
import { OpenVacancies } from "./OpenVacancies";
import { PipelineHealth } from "./PipelineHealth";
import { RecentRecommendations } from "./RecentRecommendations";
import { TasksList } from "./TasksList";
import { UpcomingInterviews } from "./UpcomingInterviews";
import { useDashboardOnboarding } from "./useDashboardOnboarding";
import { Welcome } from "./Welcome";

/** The recruiter dashboard (docs/v1/design/screens.md § Dashboard) */
export const Dashboard = () => {
  const { isPending, isNewAccount, hasUnit, firstVacancyId } =
    useDashboardOnboarding();

  if (isPending) {
    return null;
  }

  if (isNewAccount) {
    return (
      <DashboardStepper hasUnit={hasUnit} firstVacancyId={firstVacancyId} />
    );
  }

  return (
    <div className="flex flex-col gap-6 mt-1">
      <DashboardHeader />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8 flex flex-col gap-6">
          {config.isDemo ? <Welcome /> : null}
          <OpenVacancies />
          <RecentRecommendations />
          <PipelineHealth />
          <DashboardActivityLog />
        </div>
        <div className="md:col-span-4 flex flex-col gap-6">
          <UpcomingInterviews />
          <TasksList />
        </div>
      </div>
    </div>
  );
};

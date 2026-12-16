import { config } from "../root/config";
import { DashboardActivityLog } from "./DashboardActivityLog";
import { DashboardHeader } from "./DashboardHeader";
import { DashboardStepper } from "./DashboardStepper";
import { OpenJobs } from "./OpenJobs";
import { PipelineHealth } from "./PipelineHealth";
import { RecentRecommendations } from "./RecentRecommendations";
import { TasksList } from "./TasksList";
import { UpcomingInterviews } from "./UpcomingInterviews";
import { useDashboardOnboarding } from "./useDashboardOnboarding";
import { Welcome } from "./Welcome";

/** The recruiter dashboard (docs/design/screens.md § Dashboard) */
export const Dashboard = () => {
  const { isPending, isNewAccount, hasClient, firstJobId } =
    useDashboardOnboarding();

  if (isPending) {
    return null;
  }

  if (isNewAccount) {
    return <DashboardStepper hasClient={hasClient} firstJobId={firstJobId} />;
  }

  return (
    <div className="flex flex-col gap-6 mt-1">
      <DashboardHeader />
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8 flex flex-col gap-6">
          {config.isDemo ? <Welcome /> : null}
          <OpenJobs />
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

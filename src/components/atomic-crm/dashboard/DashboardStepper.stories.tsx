import type { Meta } from "@storybook/react-vite";

import { StoryWrapper } from "@/test/StoryWrapper";
import { DashboardStepper } from "./DashboardStepper";

const meta = {
  title: "Recruiting CRM/Dashboard/Dashboard Stepper",
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta;

export default meta;

export const FirstStep = () => (
  <StoryWrapper>
    <DashboardStepper hasUnit={false} />
  </StoryWrapper>
);

export const VacancyOpened = () => (
  <StoryWrapper>
    <DashboardStepper hasUnit firstVacancyId={3} />
  </StoryWrapper>
);

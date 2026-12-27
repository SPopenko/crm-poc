import type { Meta } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { useState } from "react";
import { TaskCreateSheet } from "./TaskCreateSheet";
import { StoryWrapper, buildCandidate } from "@/test/StoryWrapper";
const meta = {
  title: "Recruiting CRM/Tasks/TaskCreateSheet",
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta;

export default meta;

const defaultData = {
  candidates: [
    buildCandidate({
      first_name: "Ada",
      id: 1,
      last_name: "Lovelace",
    }),
    buildCandidate({
      first_name: "Grace",
      id: 2,
      last_name: "Hopper",
    }),
  ],
};
export const Mobile = ({
  children,
  data = defaultData,
}: {
  children?: ReactNode;
  data?: any;
}) => {
  const [open, setOpen] = useState(true);
  return (
    <StoryWrapper data={data}>
      <TaskCreateSheet open={open} onOpenChange={setOpen} />
      {children}
    </StoryWrapper>
  );
};
Mobile.globals = {
  viewport: { value: "mobile1", isRotated: false },
};

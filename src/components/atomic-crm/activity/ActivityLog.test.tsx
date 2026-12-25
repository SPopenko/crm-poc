import { render } from "vitest-browser-react";

import { buildCompany, buildContact, StoryWrapper } from "@/test/StoryWrapper";
import { ActivityLog } from "./ActivityLog";

const data = {
  companies: [
    buildCompany({ id: 1, name: "Unit Alpha" }),
    buildCompany({ id: 2, name: "Unit Bravo" }),
  ],
  contacts: [buildContact({ id: 1, company_id: 1 })],
  contact_notes: [],
};

describe("activity log", () => {
  it("lists the latest records, or those of one unit only", async () => {
    const screen = await render(
      <StoryWrapper data={data}>
        <ActivityLog companyId={1} />
      </StoryWrapper>,
    );

    await expect
      .element(screen.getByText("Ada Lovelace", { exact: false }).first())
      .toBeVisible();
    await expect
      .element(screen.getByText("Unit Alpha", { exact: false }).first())
      .toBeVisible();
    await expect
      .element(screen.getByText("Unit Bravo", { exact: false }))
      .not.toBeInTheDocument();
  });
});

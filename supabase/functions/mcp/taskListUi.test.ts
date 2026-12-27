import { renderTaskListHtml } from "./taskListUi.ts";

// Runs the link builder of the rendered guest page
const candidateUrl = (appUrl: string) => {
  const html = renderTaskListHtml(appUrl);
  const script = [
    html.match(/const CRM_BASE_URL = .*;/)![0],
    html.match(/const candidateUrl = [^;]*;/)![0],
  ].join("\n");
  return new Function(`${script}\nreturn candidateUrl(7);`)();
};

describe("candidate links of the task list", () => {
  it.each(["https://acme.github.io/crm/", "https://acme.github.io/crm"])(
    "links to the candidate page from %s",
    (appUrl) => {
      expect(candidateUrl(appUrl)).toBe(
        "https://acme.github.io/crm/#/candidates/7/show",
      );
    },
  );

  it("renders no link without an application address", () => {
    expect(candidateUrl("")).toBe("");
  });
});

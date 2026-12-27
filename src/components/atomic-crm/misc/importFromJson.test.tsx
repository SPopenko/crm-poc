import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { describe, expect, it } from "vitest";
import { useGetList } from "ra-core";

import { StoryWrapper } from "@/test/StoryWrapper";
import sample from "./import-sample.json";
import { validateImportFile } from "./importFileValidation";
import { useImportFromJson } from "./useImportFromJson";

const Harness = ({ json }: { json: string }) => {
  const [state, importFile] = useImportFromJson();
  const { data: candidates } = useGetList("candidates", {
    pagination: { page: 1, perPage: 50 },
  });
  return (
    <>
      <button onClick={() => importFile(new File([json], "import.json"))}>
        run import
      </button>
      <p data-testid="state">{state.status}</p>
      <p data-testid="stats">{JSON.stringify(state.stats)}</p>
      <p data-testid="error">{state.error?.message}</p>
      <p data-testid="oksana-tags">
        {candidates?.find((candidate) => candidate.first_name === "Oksana")
          ?.tags.length ?? "none"}
      </p>
    </>
  );
};

const runImport = async (json: string) => {
  render(
    <StoryWrapper>
      <Harness json={json} />
    </StoryWrapper>,
  );
  await page.getByRole("button", { name: "run import" }).click();
};

describe("import from JSON", () => {
  it("imports users, units with contact points, candidates, notes and tasks", async () => {
    await runImport(JSON.stringify(sample));

    await expect
      .poll(() => page.getByTestId("state").element().textContent)
      .toBe("success");
    expect(
      JSON.parse(page.getByTestId("stats").element().textContent ?? "{}"),
    ).toEqual({
      staff: 1,
      units: 2,
      contactPoints: 1,
      candidates: 3,
      notes: 1,
      tasks: 1,
    });
    // Oksana shares Olena's passport number: she gets the possible-duplicate tag
    await expect
      .poll(() => page.getByTestId("oksana-tags").element().textContent)
      .toBe("1");
  });

  it("refuses an invalid file and imports nothing", async () => {
    await runImport(JSON.stringify({ candidates: [{ id: 1 }] }));

    await expect
      .poll(() => page.getByTestId("state").element().textContent)
      .toBe("error");
    expect(page.getByTestId("error").element().textContent).toContain(
      "candidates[0] is not a valid record",
    );
    expect(page.getByTestId("stats").element().textContent).toContain(
      '"candidates":0',
    );
  });
});

describe("validateImportFile", () => {
  it("accepts the sample file", () => {
    expect(validateImportFile(JSON.stringify(sample))).toEqual([]);
  });

  it("reports text that is not JSON", () => {
    expect(validateImportFile("not json")).toEqual([
      "The file is not valid JSON.",
    ]);
  });

  it("refuses a file with no records", () => {
    expect(validateImportFile('{"vacancies": []}')).toEqual([
      "The file has no users, units, candidates, notes or tasks.",
    ]);
  });
});

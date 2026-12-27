import { render } from "vitest-browser-react";
import { page } from "vitest/browser";
import { describe, expect, it, vi } from "vitest";
import { useGetList } from "ra-core";

import { createCrmDb, StoryWrapper } from "@/test/StoryWrapper";
import { createDataProvider } from "../providers/fakerest";
import { defaultUnitTypes } from "../root/defaultConfiguration";
import type { Candidate, Tag } from "../types";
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

const importCandidates = async (
  candidates: { tags: string[]; document_number?: string }[],
  existingTags: Tag[] = [],
) => {
  const dataProvider = createDataProvider({
    db: createCrmDb({ tags: existingTags }),
    latency: 0,
    silent: true,
  });
  render(
    <StoryWrapper dataProvider={dataProvider}>
      <Harness
        json={JSON.stringify({
          candidates: candidates.map((candidate, index) => ({
            id: index + 1,
            first_name: "Jane",
            last_name: `Doe${index}`,
            ...candidate,
          })),
        })}
      />
    </StoryWrapper>,
  );
  await page.getByRole("button", { name: "run import" }).click();
  await expect
    .poll(() => page.getByTestId("state").element().textContent)
    .toBe("success");

  const listParams = {
    filter: {},
    pagination: { page: 1, perPage: 100 },
    sort: { field: "id", order: "ASC" as const },
  };
  const { data: tags } = await dataProvider.getList<Tag>("tags", listParams);
  const { data: imported } = await dataProvider.getList<Candidate>(
    "candidates",
    listParams,
  );
  return { tags, imported };
};

describe("import from JSON: tags", () => {
  it("reuses an existing tag", async () => {
    const existing = { id: 7, name: "React", color: "#f9f9f9" };

    const { tags, imported } = await importCandidates(
      [{ tags: ["React"] }, { tags: [" React "] }, { tags: ["React"] }],
      [existing],
    );

    expect(tags).toHaveLength(1);
    expect(imported.map((candidate) => candidate.tags)).toEqual([
      [7],
      [7],
      [7],
    ]);
  });

  it("creates a new tag once and stores it once per candidate", async () => {
    const { tags, imported } = await importCandidates([
      { tags: ["React", " React "] },
      { tags: ["React "] },
      { tags: ["React"] },
    ]);

    expect(tags.map(({ name }) => name)).toEqual(["React"]);
    expect(imported.map((candidate) => candidate.tags)).toEqual(
      Array(3).fill([tags[0].id]),
    );
  });

  it("creates the possible-duplicate tag once when the file also names it", async () => {
    const { tags, imported } = await importCandidates([
      { tags: ["possible-duplicate"], document_number: "AB123456" },
      { tags: [], document_number: "AB123456" },
    ]);

    expect(tags.map(({ name }) => name)).toEqual(["possible-duplicate"]);
    expect(imported.map((candidate) => candidate.tags)).toEqual(
      Array(2).fill([tags[0].id]),
    );
  });
});

describe("import from JSON: employer", () => {
  it("stores current_company, else the name of the unit of the file, even a unit that was not created", async () => {
    const fake = createDataProvider({
      db: createCrmDb(),
      latency: 0,
      silent: true,
    });
    const create = vi.fn(
      async (resource: string, params: Parameters<typeof fake.create>[1]) => {
        if (resource === "units") throw new Error("refused");
        return fake.create(resource, params);
      },
    );
    render(
      <StoryWrapper
        dataProvider={{ ...fake, create: create as typeof fake.create }}
      >
        <Harness
          json={JSON.stringify({
            candidates: [
              { id: 1, first_name: "A", last_name: "One", unit_id: 10 },
              {
                id: 2,
                first_name: "B",
                last_name: "Two",
                unit_id: 10,
                current_company: "Acme",
              },
            ],
            units: [{ id: 10, name: "Json Unit" }],
          })}
        />
      </StoryWrapper>,
    );

    await page.getByRole("button", { name: "run import" }).click();
    await expect
      .poll(() => page.getByTestId("state").element().textContent)
      .toBe("success");

    const { data } = await fake.getList("candidates", {
      filter: {},
      pagination: { page: 1, perPage: 10 },
      sort: { field: "last_name", order: "ASC" },
    });
    expect(data.map(({ current_company }) => current_company)).toEqual([
      "Json Unit",
      "Acme",
    ]);
  });
});

describe("validateImportFile", () => {
  it("accepts the sample file", () => {
    expect(validateImportFile(JSON.stringify(sample))).toEqual([]);
  });

  it("uses only unit types of the default settings", () => {
    const defaults = defaultUnitTypes.map(({ value }) => value);

    expect(
      sample.units.filter(({ unit_type }) => !defaults.includes(unit_type)),
    ).toEqual([]);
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

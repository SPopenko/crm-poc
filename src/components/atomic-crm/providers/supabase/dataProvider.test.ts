import type { GetListParams } from "ra-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getDataProvider } from "./dataProvider";

const rpc = vi.fn();

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    rpc,
    auth: { getSession: async () => ({ data: { session: null } }) },
  }),
}));

// Hoisted: config is read once, when the imports above load.
vi.hoisted(() => {
  window._atomicCrmConfig = {
    supabaseUrl: "http://localhost:54321",
    supabasePublishableKey: "test-key",
  };
});

/** Every request the provider sends, answered with an empty list */
let requests: URL[] = [];

beforeEach(() => {
  requests = [];
  rpc.mockReset();
  vi.spyOn(window, "fetch").mockImplementation(async (input) => {
    requests.push(new URL(String(input)));
    return new Response("[]", {
      headers: {
        "Content-Type": "application/json",
        "Content-Range": "0-0/0",
      },
    });
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const listParams = (params: Partial<GetListParams> = {}): GetListParams => ({
  filter: {},
  pagination: { page: 1, perPage: 25 },
  sort: { field: "id", order: "ASC" },
  ...params,
});

const lastRequest = () => requests[requests.length - 1];

/** The condition "every word in at least one of the columns" */
const everyWord = (columns: string[], ...words: string[]) =>
  `(${words
    .map(
      (word) =>
        `or(${columns.map((column) => `${column}.ilike.*${word}*`).join(",")})`,
    )
    .join(",")})`;

describe("list search with q", () => {
  it.each([
    ["vacancies_summary", ["title", "position_code", "skills_text"]],
    ["staff", ["first_name", "last_name"]],
    [
      "candidates",
      [
        "first_name",
        "last_name",
        "unit_name",
        "title",
        "email_fts",
        "phone_fts",
        "background",
        "current_company",
        "location_text",
      ],
    ],
    ["candidates_summary", ["first_name", "last_name"]],
    ["units", ["name", "phone_number", "website", "city"]],
  ])("requires every word on %s", async (resource, columns) => {
    await getDataProvider().getList(
      resource,
      listParams({ filter: { q: "Senior driver" } }),
    );

    expect(lastRequest().searchParams.get("and")).toBe(
      everyWord(columns, "Senior", "driver"),
    );
    expect(lastRequest().searchParams.has("q")).toBe(false);
  });

  it("adds no condition when q only holds characters of the filter syntax", async () => {
    await getDataProvider().getList(
      "staff",
      listParams({ filter: { q: ' ,()"\\ ' } }),
    );

    expect([...lastRequest().searchParams.keys()].sort()).toEqual([
      "limit",
      "offset",
      "order",
    ]);
  });

  it("drops raw query keys that come with the filter, such as from a link", async () => {
    await getDataProvider().getList(
      "staff",
      listParams({
        filter: { "and@": "(id.eq.1)", "query@": "driver" },
      }),
    );

    expect(lastRequest().searchParams.has("and")).toBe(false);
    expect(lastRequest().searchParams.has("query")).toBe(false);
  });
});

describe("list order", () => {
  it.each([
    ["DESC", "opened_at.desc.nullslast,id.asc"],
    ["ASC", "opened_at.asc,id.asc"],
  ] as const)("ends a %s sort with the id", async (order, expected) => {
    await getDataProvider().getList(
      "vacancies_summary",
      listParams({ sort: { field: "opened_at", order } }),
    );

    expect(lastRequest().searchParams.get("order")).toBe(expected);
  });

  it("ends the sort of a related list with the id", async () => {
    await getDataProvider().getManyReference("candidate_notes", {
      ...listParams({ sort: { field: "date", order: "DESC" } }),
      target: "candidate_id",
      id: 1,
    });

    expect(lastRequest().searchParams.get("order")).toBe(
      "date.desc.nullslast,id.asc",
    );
  });

  it("leaves a sort by id unchanged", async () => {
    await getDataProvider().getList(
      "staff",
      listParams({ sort: { field: "id", order: "DESC" } }),
    );

    expect(lastRequest().searchParams.get("order")).toBe("id.desc.nullslast");
  });
});

describe("globalSearch", () => {
  it("rejects with the HTTP status so an expired session logs out", async () => {
    rpc.mockResolvedValue({
      data: null,
      error: { code: "PGRST303", message: "JWT expired" },
      status: 401,
    });

    await expect(
      getDataProvider().globalSearch("acme", ["units"], 10),
    ).rejects.toMatchObject({ status: 401 });
  });
});

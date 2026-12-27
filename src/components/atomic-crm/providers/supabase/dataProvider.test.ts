import type { GetListParams } from "ra-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ConfigurationConflictError } from "../commons/configurationRecord";
import { getAuthProvider } from "./authProvider";
import { getDataProvider } from "./dataProvider";

const { rpc, from, invoke, upload, getSession, getUser, single } = vi.hoisted(
  () => ({
    from: vi.fn(),
    rpc: vi.fn(),
    invoke: vi.fn(),
    upload: vi.fn(),
    getSession: vi.fn(),
    getUser: vi.fn(),
    single: vi.fn(),
  }),
);

const PUBLIC_URL =
  "http://localhost:54321/storage/v1/object/public/attachments/0.1.png";

vi.mock("./supabase", () => ({
  getSupabaseClient: () => ({
    rpc,
    functions: { invoke },
    auth: { getSession, getUser },
    from,
    storage: {
      from: () => ({
        upload,
        getPublicUrl: () => ({ data: { publicUrl: PUBLIC_URL } }),
      }),
    },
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
  getSession.mockResolvedValue({ data: { session: null } });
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

describe("many ids", () => {
  const ids = Array.from({ length: 1300 }, (_, index) => index + 1);
  const requestedIds = () =>
    requests.map((url) =>
      url.searchParams.get("id")!.slice("in.(".length, -1).split(","),
    );

  beforeEach(() => {
    // answers with the rows it was asked for, or deleted
    vi.mocked(window.fetch).mockImplementation(async (input) => {
      const url = new URL(String(input));
      requests.push(url);
      const rows = url.searchParams
        .get("id")!
        .slice("in.(".length, -1)
        .split(",")
        .map((id) => ({ id: Number(id) }));
      return new Response(JSON.stringify(rows), {
        headers: { "Content-Type": "application/json" },
      });
    });
  });

  it.each(["getMany", "deleteMany"] as const)(
    "%s processes them all, 500 at a time",
    async (method) => {
      const { data } = await getDataProvider()[method]("tags", { ids });

      expect(requestedIds().map((batch) => batch.length)).toEqual([
        500, 500, 300,
      ]);
      expect(data).toHaveLength(1300);
    },
  );
});

describe("candidates list search", () => {
  const searchCandidates = (search: string) =>
    getDataProvider().getList(
      "candidates",
      listParams({
        filter: { search, "tags@cs": "{1}", "location_text@ilike": "york" },
        pagination: { page: 2, perPage: 25 },
        sort: { field: "last_seen", order: "DESC" },
      }),
    );

  beforeEach(() => {
    rpc.mockResolvedValue({ data: [], error: null, status: 200 });
  });

  it("sends one list request carrying the search, filters, sort and page", async () => {
    await searchCandidates("driver");

    expect(requests).toHaveLength(1);
    expect(requests[0].pathname).toBe("/rest/v1/rpc/search_candidates");
    expect(Object.fromEntries(requests[0].searchParams)).toEqual({
      // the space keeps PostgREST from reading an operator in the text
      query: " driver",
      tags: "cs.{1}",
      location_text: "ilike.*york*",
      order: "last_seen.desc.nullslast,id.asc",
      offset: "25",
      limit: "25",
    });
    expect(vi.mocked(window.fetch).mock.calls[0][1]?.headers).toSatisfy(
      (headers: Headers) => headers.get("Prefer") === "count=exact",
    );
  });

  it.each(["in.progress", "eq.driver", "not.x"])(
    "passes %s as text to search for",
    async (search) => {
      await searchCandidates(search);

      expect(requests[0].searchParams.get("query")).toBe(` ${search}`);
    },
  );

  it("lists without the function when the search is blank", async () => {
    await searchCandidates("  ");

    expect(requests.map(({ pathname }) => pathname)).toEqual([
      "/rest/v1/candidates_summary",
    ]);
    expect(requests[0].searchParams.has("search")).toBe(false);
  });

  it("shows the excerpt of a candidate found through a note", async () => {
    rpc.mockResolvedValue({
      data: [
        {
          resource: "candidate_notes",
          record_id: 9,
          candidate_id: 4,
          content: "Mentored a team on terraform",
        },
      ],
      error: null,
      status: 200,
    });
    vi.mocked(window.fetch).mockResolvedValue(
      new Response('[{"id":4},{"id":5}]', {
        headers: {
          "Content-Type": "application/json",
          "Content-Range": "0-1/2",
        },
      }),
    );

    const { data, total } = await searchCandidates("terraform");

    expect(total).toBe(2);
    expect(data.map(({ search_snippet }) => search_snippet)).toEqual([
      "Mentored a team on terraform",
      undefined,
    ]);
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

/** A query builder recording its filters and answering with this result */
const query = (result: object) => {
  const builder = {
    select: vi.fn(() => builder),
    update: vi.fn(() => builder),
    eq: vi.fn(() => builder),
    single: vi.fn(async () => result),
    maybeSingle: vi.fn(async () => result),
  };
  return builder;
};

describe("updateConfiguration", () => {
  const config = { currency: "UAH" } as never;

  it("checks the version in the update itself and returns the new one", async () => {
    const update = query({ data: { config, xmin: "8" }, error: null });
    from.mockReset().mockReturnValueOnce(update);

    const saved = await getDataProvider().updateConfiguration(config, "7");

    expect(saved).toEqual({ config, version: "8" });
    expect(update.eq).toHaveBeenCalledWith("xmin", "7");
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("reports a conflict when the stored version changed", async () => {
    from
      .mockReset()
      .mockReturnValueOnce(query({ data: null, error: null }))
      .mockReturnValueOnce(query({ data: { config, xmin: "9" }, error: null }));

    await expect(
      getDataProvider().updateConfiguration(config, "7"),
    ).rejects.toBeInstanceOf(ConfigurationConflictError);
  });

  it("does not report a conflict when the update is not allowed", async () => {
    from
      .mockReset()
      .mockReturnValueOnce(query({ data: null, error: null }))
      .mockReturnValueOnce(query({ data: { config, xmin: "7" }, error: null }));

    const error = await getDataProvider()
      .updateConfiguration(config, "7")
      .catch((reason) => reason);

    expect(error).not.toBeInstanceOf(ConfigurationConflictError);
    expect(error.message).toBe("Not allowed to change the configuration");
    expect(error.status).toBeUndefined();
  });
});

describe("staffUpdate", () => {
  const newPicture = () => ({
    src: "data:image/png;base64,iVBORw0KGgo=",
    title: "me.png",
    rawFile: new File(["x"], "me.png", { type: "image/png" }),
  });
  const sentBody = () => invoke.mock.calls[0][1].body;

  beforeEach(() => {
    vi.resetAllMocks();
    from.mockReturnValue({ select: () => ({ match: () => ({ single }) }) });
    invoke.mockResolvedValue({ data: { data: { id: 1 } }, error: null });
    upload.mockResolvedValue({ error: null });
  });

  it("uploads a new picture and sends its stored URL, leaving the form value alone", async () => {
    const avatar = newPicture();
    const original = { ...avatar };

    await getDataProvider().staffUpdate(1, { avatar });

    expect(upload).toHaveBeenCalledTimes(1);
    expect(sentBody().avatar.src).toBe(PUBLIC_URL);
    expect(avatar).toEqual(original);
  });

  it("does not call the users function when the upload fails", async () => {
    upload.mockResolvedValue({ error: new Error("refused") });

    await expect(
      getDataProvider().staffUpdate(1, { avatar: newPicture() }),
    ).rejects.toThrow("Failed to upload attachment");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("sends null to remove the picture", async () => {
    await getDataProvider().staffUpdate(1, { avatar: null });

    expect(sentBody().avatar).toBeNull();
  });

  it("lets the next identity read see the change", async () => {
    getUser.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    getSession.mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
      error: null,
    });
    single.mockResolvedValue({
      data: { id: 1, first_name: "John", last_name: "Doe" },
      error: null,
    });
    const { getIdentity } = getAuthProvider();
    await getIdentity!();
    single.mockResolvedValue({
      data: { id: 1, first_name: "Jane", last_name: "Doe" },
      error: null,
    });

    await getDataProvider().staffUpdate(1, { first_name: "Jane" });

    await expect(getIdentity!()).resolves.toMatchObject({
      fullName: "Jane Doe",
    });
  });
});

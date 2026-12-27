import type { DataProvider } from "ra-core";
import { describe, expect, it, vi } from "vitest";

import type { Candidate } from "../../types";
import {
  flagPossibleDuplicate,
  POSSIBLE_DUPLICATE_TAG,
} from "./importDuplicates";

const candidate = (overrides: Partial<Candidate>) =>
  ({
    tags: [],
    phone_jsonb: [],
    ...overrides,
  }) as unknown as Candidate;

const buildProvider = (candidates: Candidate[]) => {
  const tags = [{ id: 40, name: POSSIBLE_DUPLICATE_TAG }];
  return {
    getList: async (resource: string) => {
      const data = resource === "tags" ? tags : candidates;
      return { data, total: data.length };
    },
    create: async (_resource: string, { data }: { data: object }) => {
      const created = { id: 41, ...data };
      tags.push(created as never);
      return { data: created };
    },
  } as unknown as DataProvider;
};

describe("flagPossibleDuplicate", () => {
  it("adds the possible-duplicate tag when another record shares the passport", async () => {
    const other = candidate({ id: 2, document_number: "AB123456" });
    const edited = candidate({
      id: 1,
      document_number: "ab 123456",
      tags: [5],
    });

    const saved = await flagPossibleDuplicate(
      buildProvider([edited, other]),
      edited,
    );

    expect(saved.tags).toEqual([5, 40]);
  });

  it("leaves a record alone when nothing is shared", async () => {
    const other = candidate({ id: 2, document_number: "ZZ999999" });
    const edited = candidate({ id: 1, document_number: "AB123456" });

    const saved = await flagPossibleDuplicate(
      buildProvider([edited, other]),
      edited,
    );

    expect(saved).toBe(edited);
  });
});

describe("flagPossibleDuplicate on edit", () => {
  const previous = candidate({
    id: 1,
    document_number: "AB123456",
    phone_jsonb: [{ number: "+44 20 7946 0958", type: "Work" }],
  });
  const other = candidate({ id: 2, document_number: "ZZ999999" });

  it("skips the lookup when the identifiers are only reformatted", async () => {
    const dataProvider = buildProvider([previous, other]);
    const getList = vi.spyOn(dataProvider, "getList");
    const edited = candidate({
      ...previous,
      document_number: "ab 123-456",
      phone_jsonb: [{ number: "020 7946 0958", type: "Home" }],
    });

    const saved = await flagPossibleDuplicate(dataProvider, edited, previous);

    expect(saved).toBe(edited);
    expect(getList).not.toHaveBeenCalled();
  });

  it("asks only for the identifier columns when one changed", async () => {
    const dataProvider = buildProvider([previous, other]);
    const getList = vi.spyOn(dataProvider, "getList");
    const edited = candidate({ ...previous, document_number: "ZZ999999" });

    const saved = await flagPossibleDuplicate(dataProvider, edited, previous);

    expect(saved.tags).toEqual([40]);
    expect(getList).toHaveBeenCalledWith(
      "candidates",
      expect.objectContaining({
        meta: {
          columns: ["id", "document_number", "phone_jsonb", "email_jsonb"],
        },
      }),
    );
  });
});

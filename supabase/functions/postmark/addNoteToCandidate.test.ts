// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  addNoteToCandidate,
  findActiveStaffMemberByEmail,
  getOrCreateUnitFromDomain,
  getOrCreateCandidateFromEmailInfo,
} from "./addNoteToCandidate";

const mockFrom = vi.hoisted(() => vi.fn());

vi.mock("../_shared/supabaseAdmin.ts", () => ({
  supabaseAdmin: {
    from: (...args: unknown[]) => mockFrom(...args),
  },
}));

const secondaryLookupResult = (
  rows: unknown[],
  error: { message: string } | null = null,
) => ({
  neq: () => ({
    order: () => ({
      limit: () => Promise.resolve({ data: error ? null : rows, error }),
    }),
  }),
});

// The filtered lookups take the first match: order(...).limit(1).maybeSingle()
const single = <T>(end: { maybeSingle: T }) => ({
  order: () => ({ limit: () => end }),
});

const primaryLookupMiss = {
  select: () => ({
    eq: () => ({
      neq: () => ({
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
      }),
    }),
  }),
};

describe("addNoteToCandidate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterAll(() => {
    vi.resetAllMocks();
  });
  describe("getOrCreateUnitFromDomain", () => {
    it("returns the existing unit when it already exists in the database", async () => {
      const existingUnit = {
        id: 1,
        name: "Acme",
        website: "https://acme.com",
        staff_id: 42,
      };
      mockFrom.mockReturnValue({
        select: () => ({
          or: () =>
            single({
              maybeSingle: () =>
                Promise.resolve({ data: existingUnit, error: null }),
            }),
        }),
      });

      const result = await getOrCreateUnitFromDomain({
        domain: "acme.com",
        staffId: 42,
        unitName: "Acme",
        website: "https://acme.com",
      });

      expect(result).toEqual(existingUnit);
      expect(mockFrom).toHaveBeenCalledWith("units");
    });

    it("throws when fetching the unit fails", async () => {
      mockFrom.mockReturnValue({
        select: () => ({
          or: () =>
            single({
              maybeSingle: () =>
                Promise.resolve({ data: null, error: { message: "DB error" } }),
            }),
        }),
      });

      await expect(
        getOrCreateUnitFromDomain({
          domain: "acme.com",
          staffId: 42,
          unitName: "Acme",
          website: "https://acme.com",
        }),
      ).rejects.toThrow(
        "Could not fetch units from database, name: acme.com, error: DB error",
      );
    });

    it("returns null for a known mail provider domain without creating a unit", async () => {
      const result = await getOrCreateUnitFromDomain({
        domain: "gmail.com",
        staffId: 42,
        unitName: "Gmail",
        website: "https://gmail.com",
      });

      expect(result).toBeNull();
      // No database calls should be made for mail providers
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("creates and returns a new unit when it does not exist and domain is not a mail provider", async () => {
      const newUnit = {
        id: 2,
        name: "Acme",
        website: "https://acme.com",
        staff_id: 42,
      };
      mockFrom
        .mockReturnValueOnce({
          // first call: fetch
          select: () => ({
            or: () =>
              single({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          // second call: insert
          insert: () => ({
            select: () => Promise.resolve({ data: [newUnit], error: null }),
          }),
        });

      const result = await getOrCreateUnitFromDomain({
        domain: "acme.com",
        staffId: 42,
        unitName: "Acme",
        website: "https://acme.com",
      });

      expect(result).toEqual(newUnit);
      expect(mockFrom).toHaveBeenCalledTimes(2);
      expect(mockFrom).toHaveBeenNthCalledWith(2, "units");
    });

    it("throws when creating the unit fails", async () => {
      mockFrom
        .mockReturnValueOnce({
          select: () => ({
            or: () =>
              single({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          insert: () => ({
            select: () =>
              Promise.resolve({
                data: null,
                error: { message: "Insert failed" },
              }),
          }),
        });

      await expect(
        getOrCreateUnitFromDomain({
          domain: "acme.com",
          staffId: 42,
          unitName: "Acme",
          website: "https://acme.com",
        }),
      ).rejects.toThrow(
        "Could not create unit in database, domain: acme.com, error: Insert failed",
      );
    });
  });

  describe("getOrCreateCandidateFromEmailInfo", () => {
    const candidateParams = {
      email: "alice@acme.com",
      firstName: "Alice",
      lastName: "Smith",
      staffId: 42,
      domain: "acme.com",
      unitName: "Acme",
      website: "https://acme.com",
    };

    it("returns the existing candidate when it already exists in the database", async () => {
      const existingCandidate = {
        id: 10,
        first_name: "Alice",
        last_name: "Smith",
      };
      mockFrom.mockReturnValue({
        select: () => ({
          contains: () =>
            single({
              maybeSingle: () =>
                Promise.resolve({ data: existingCandidate, error: null }),
            }),
        }),
      });

      const result = await getOrCreateCandidateFromEmailInfo(candidateParams);

      expect(result).toEqual(existingCandidate);
      expect(mockFrom).toHaveBeenCalledWith("candidates");
    });

    it("throws when fetching the candidate fails", async () => {
      mockFrom.mockReturnValue({
        select: () => ({
          contains: () =>
            single({
              maybeSingle: () =>
                Promise.resolve({ data: null, error: { message: "DB error" } }),
            }),
        }),
      });

      await expect(
        getOrCreateCandidateFromEmailInfo(candidateParams),
      ).rejects.toThrow(
        "Could not fetch candidate from database, email: alice@acme.com, error: DB error",
      );
    });

    it("creates and returns a new candidate with the associated unit", async () => {
      const newCandidate = {
        id: 11,
        first_name: "Alice",
        last_name: "Smith",
        unit_id: 1,
      };
      const existingUnit = {
        id: 1,
        name: "Acme",
        website: "https://acme.com",
        staff_id: 42,
      };

      mockFrom
        .mockReturnValueOnce({
          // 1st call: fetch candidate → not found
          select: () => ({
            contains: () =>
              single({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          // 2nd call: fetch unit → found
          select: () => ({
            or: () =>
              single({
                maybeSingle: () =>
                  Promise.resolve({ data: existingUnit, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          // 3rd call: insert candidate
          insert: () => ({
            select: () =>
              Promise.resolve({ data: [newCandidate], error: null }),
          }),
        });

      const result = await getOrCreateCandidateFromEmailInfo(candidateParams);

      expect(result).toEqual(newCandidate);
      expect(mockFrom).toHaveBeenCalledTimes(3);
    });

    it("creates a candidate with null unit_id when domain is a mail provider", async () => {
      const newCandidate = {
        id: 12,
        first_name: "Alice",
        last_name: "Smith",
        unit_id: null,
      };

      mockFrom
        .mockReturnValueOnce({
          // 1st call: fetch candidate → not found
          select: () => ({
            contains: () =>
              single({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          // 2nd call: insert candidate (with null unit_id)
          insert: () => ({
            select: () =>
              Promise.resolve({ data: [newCandidate], error: null }),
          }),
        });

      const result = await getOrCreateCandidateFromEmailInfo({
        ...candidateParams,
        email: "alice@gmail.com",
        domain: "gmail.com",
        unitName: "Gmail",
        website: "https://gmail.com",
      });

      expect(result).toEqual(newCandidate);
      // Only 2 froms: candidates fetch, candidates insert (no unit fetch/insert for mail provider)
      expect(mockFrom).toHaveBeenCalledTimes(2);
    });

    it("throws when creating the candidate fails", async () => {
      const existingUnit = {
        id: 1,
        name: "Acme",
        website: "https://acme.com",
        staff_id: 42,
      };

      mockFrom
        .mockReturnValueOnce({
          select: () => ({
            contains: () =>
              single({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          select: () => ({
            or: () =>
              single({
                maybeSingle: () =>
                  Promise.resolve({ data: existingUnit, error: null }),
              }),
          }),
        })
        .mockReturnValueOnce({
          insert: () => ({
            select: () =>
              Promise.resolve({
                data: null,
                error: { message: "Insert failed" },
              }),
          }),
        });

      await expect(
        getOrCreateCandidateFromEmailInfo(candidateParams),
      ).rejects.toThrow(
        "Could not create candidate in database, email: alice@acme.com, error: Insert failed",
      );
    });
  });

  describe("findActiveStaffMemberByEmail", () => {
    it("returns the active staff member whose primary email matches the sender", async () => {
      const staffRecord = { id: 1, email: "staff@unit.com" };
      mockFrom.mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            neq: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: staffRecord, error: null }),
            }),
          }),
        }),
      });

      const result = await findActiveStaffMemberByEmail("staff@unit.com");

      expect(result.data).toEqual(staffRecord);
      expect(mockFrom).toHaveBeenCalledTimes(1);
    });

    it("looks up the secondary emails when no primary email matches", async () => {
      const staffRecord = {
        id: 1,
        email: "staff@unit.com",
        secondary_emails: ["perso@gmail.com"],
      };
      const contains = vi
        .fn()
        .mockReturnValue(secondaryLookupResult([staffRecord]));

      mockFrom
        .mockReturnValueOnce({
          select: () => ({
            eq: () => ({
              neq: () => ({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
            }),
          }),
        })
        .mockReturnValueOnce({ select: () => ({ contains }) });

      const result = await findActiveStaffMemberByEmail("perso@gmail.com");

      expect(result.data).toEqual(staffRecord);
      expect(contains).toHaveBeenCalledWith(
        "secondary_emails",
        '["perso@gmail.com"]',
      );
    });

    it("attributes to nobody when two staff share the same secondary email", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      mockFrom.mockReturnValueOnce(primaryLookupMiss).mockReturnValueOnce({
        select: () => ({
          contains: () =>
            secondaryLookupResult([
              { id: 3, email: "a@unit.com" },
              { id: 9, email: "b@unit.com" },
            ]),
        }),
      });

      const result = await findActiveStaffMemberByEmail("shared@x.com");

      expect(result.data).toBe(null);
      expect(result.error).toBe(null);

      consoleSpy.mockRestore();
    });

    it("names both staff in the logs when it refuses an ambiguous sender", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      mockFrom.mockReturnValueOnce(primaryLookupMiss).mockReturnValueOnce({
        select: () => ({
          contains: () =>
            secondaryLookupResult([
              { id: 3, email: "a@unit.com" },
              { id: 9, email: "b@unit.com" },
            ]),
        }),
      });

      await findActiveStaffMemberByEmail("shared@x.com");

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("shared@x.com"),
      );
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("3, 9"));

      consoleSpy.mockRestore();
    });

    it("surfaces a failure of the secondary lookup instead of reporting no sale", async () => {
      mockFrom.mockReturnValueOnce(primaryLookupMiss).mockReturnValueOnce({
        select: () => ({
          contains: () => secondaryLookupResult([], { message: "DB error" }),
        }),
      });

      const result = await findActiveStaffMemberByEmail("perso@gmail.com");

      expect(result.data).toBe(null);
      expect(result.error).toEqual({ message: "DB error" });
    });

    it("returns no sale rather than an error when nothing matches", async () => {
      mockFrom
        .mockReturnValueOnce({
          select: () => ({
            eq: () => ({
              neq: () => ({
                maybeSingle: () => Promise.resolve({ data: null, error: null }),
              }),
            }),
          }),
        })
        .mockReturnValueOnce({
          select: () => ({ contains: () => secondaryLookupResult([]) }),
        });

      const result = await findActiveStaffMemberByEmail("nobody@x.com");

      expect(result.data).toBe(null);
      expect(result.error).toBe(null);
    });

    it("lowercases the sender, since the jsonb lookup is case sensitive unlike the citext column", async () => {
      const staffRecord = {
        id: 1,
        email: "staff@unit.com",
        secondary_emails: ["perso@gmail.com"],
      };
      const eq = vi.fn().mockReturnValue({
        neq: () => ({
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        }),
      });
      const contains = vi
        .fn()
        .mockReturnValue(secondaryLookupResult([staffRecord]));

      mockFrom
        .mockReturnValueOnce({ select: () => ({ eq }) })
        .mockReturnValueOnce({ select: () => ({ contains }) });

      const result = await findActiveStaffMemberByEmail("  Perso@Gmail.COM  ");

      expect(eq).toHaveBeenCalledWith("email", "perso@gmail.com");
      expect(contains).toHaveBeenCalledWith(
        "secondary_emails",
        '["perso@gmail.com"]',
      );
      expect(result.data).toEqual(staffRecord);
    });

    it("does not look up the secondary emails when the first query fails", async () => {
      mockFrom.mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            neq: () => ({
              maybeSingle: () =>
                Promise.resolve({ data: null, error: { message: "DB error" } }),
            }),
          }),
        }),
      });

      const result = await findActiveStaffMemberByEmail("staff@unit.com");

      expect(result.error).toEqual({ message: "DB error" });
      expect(mockFrom).toHaveBeenCalledTimes(1);
    });
  });

  describe("addNoteToCandidate", () => {
    const staff = { id: 1 };
    const baseParams = {
      staff,
      staffEmail: "staff@unit.com",
      email: "alice@acme.com",
      domain: "acme.com",
      firstName: "Alice",
      lastName: "Smith",
      noteContent: "A note",
      attachments: [],
      unitName: "Acme",
      website: "https://acme.com",
    };

    const candidateFound = (candidate: unknown) => ({
      select: () => ({
        contains: () =>
          single({
            maybeSingle: () =>
              Promise.resolve({ data: candidate, error: null }),
          }),
      }),
    });

    it("creates a note and returns undefined on success", async () => {
      const existingCandidate = {
        id: 10,
        first_name: "Alice",
        last_name: "Smith",
      };

      mockFrom
        .mockReturnValueOnce(candidateFound(existingCandidate))
        .mockReturnValueOnce({
          insert: () => Promise.resolve({ error: null }),
        })
        .mockReturnValueOnce({
          update: () => ({
            eq: () => Promise.resolve({ error: null }),
          }),
        });

      const result = await addNoteToCandidate(baseParams);

      expect(result).toBeUndefined();
      expect(mockFrom).toHaveBeenCalledTimes(3);
      expect(mockFrom).toHaveBeenNthCalledWith(2, "candidate_notes");
      expect(mockFrom).toHaveBeenNthCalledWith(3, "candidates");
    });

    it("files the note under the sale it was given, without looking one up", async () => {
      const insertNote = vi.fn().mockResolvedValue({ error: null });

      mockFrom
        .mockReturnValueOnce(candidateFound({ id: 10 }))
        .mockReturnValueOnce({ insert: insertNote })
        .mockReturnValueOnce({
          update: () => ({
            eq: () => Promise.resolve({ error: null }),
          }),
        });

      const result = await addNoteToCandidate({
        ...baseParams,
        staff: { id: 7 },
      });

      expect(result).toBeUndefined();
      expect(insertNote).toHaveBeenCalledWith(
        expect.objectContaining({ staff_id: 7, candidate_id: 10 }),
      );
      expect(mockFrom).not.toHaveBeenCalledWith("staff");
    });

    it("returns 500 when inserting the note into candidate_notes fails", async () => {
      mockFrom
        .mockReturnValueOnce(candidateFound({ id: 10 }))
        .mockReturnValueOnce({
          insert: () =>
            Promise.resolve({ error: { message: "Insert failed" } }),
        });

      const response = await addNoteToCandidate(baseParams);

      expect(response).toBeInstanceOf(Response);
      expect(response!.status).toBe(500);
      expect(await response!.text()).toBe(
        "Could not add note to candidate alice@acme.com, staff staff@unit.com",
      );
      expect(mockFrom).toHaveBeenCalledTimes(2);
    });

    it("returns 500 when getOrCreateCandidateFromEmailInfo throws", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      mockFrom.mockReturnValueOnce({
        select: () => ({
          contains: () =>
            single({
              maybeSingle: () =>
                Promise.resolve({ data: null, error: { message: "DB error" } }),
            }),
        }),
      });

      const response = await addNoteToCandidate(baseParams);

      expect(response).toBeInstanceOf(Response);
      expect(response!.status).toBe(500);
      expect(await response!.text()).toBe(
        "Could not get or create candidate from database, email: alice@acme.com, staff: staff@unit.com",
      );
      expect(consoleSpy).toHaveBeenCalled();

      consoleSpy.mockRestore();
    });
  });
});

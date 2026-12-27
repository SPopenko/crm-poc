import { mergeSubmission } from "./mergeSubmission.ts";

// The database driver returns timestamptz columns as Date objects
const at = (day: string) => new Date(`${day}T10:00:00Z`);
const never = { submitted_at: null, submitted_by: null };

describe("mergeSubmission", () => {
  it("takes the dropped pair when the kept application was never submitted", () => {
    const dropped = { submitted_at: at("2026-12-01"), submitted_by: 7 };

    expect(mergeSubmission(never, dropped)).toEqual(dropped);
  });

  it("changes nothing when the kept submission is the earlier one", () => {
    const kept = { submitted_at: at("2026-12-01"), submitted_by: 7 };
    const dropped = { submitted_at: at("2026-12-05"), submitted_by: 8 };

    expect(mergeSubmission(kept, dropped)).toBeNull();
  });

  it("takes the whole dropped pair when it was submitted earlier", () => {
    const kept = { submitted_at: at("2026-12-05"), submitted_by: 7 };
    const dropped = { submitted_at: at("2026-12-01"), submitted_by: 8 };

    expect(mergeSubmission(kept, dropped)).toEqual(dropped);
  });

  it("fills a missing recruiter from the other application", () => {
    const kept = { submitted_at: at("2026-12-05"), submitted_by: 7 };
    const dropped = { submitted_at: at("2026-12-01"), submitted_by: null };

    expect(mergeSubmission(kept, dropped)).toEqual({
      submitted_at: at("2026-12-01"),
      submitted_by: 7,
    });
    expect(mergeSubmission(dropped, kept)).toEqual({
      submitted_at: at("2026-12-01"),
      submitted_by: 7,
    });
  });

  it("changes nothing when neither application was submitted", () => {
    expect(mergeSubmission(never, never)).toBeNull();
    expect(mergeSubmission({}, {})).toBeNull();
  });
});

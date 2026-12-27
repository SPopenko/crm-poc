import type { Vacancy } from "../types";
import { getDuplicateVacancyData } from "./duplicateVacancy";

describe("getDuplicateVacancyData", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("opens the copy on the local date, even when UTC is still on the day before", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T22:30:00Z"));
    // UTC+3
    vi.spyOn(Date.prototype, "getTimezoneOffset").mockReturnValue(-180);

    const copy = getDuplicateVacancyData({ title: "Driver" } as Vacancy);

    expect(copy.opened_at).toBe("2026-01-02");
  });
});

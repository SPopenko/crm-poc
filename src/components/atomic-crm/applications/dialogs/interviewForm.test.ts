import { commands } from "vitest/browser";

import {
  rescheduledAt,
  toInterviewData,
  toLocalDateTime,
} from "./interviewForm";

describe.each([
  { zone: "Europe/Kyiv", date: "2026-07-02", time: "00:30" },
  { zone: "America/New_York", date: "2026-07-01", time: "17:30" },
])("rescheduling in $zone", ({ zone, date, time }) => {
  const stored = "2026-07-01T21:30:45.000Z";

  beforeEach(async () => {
    await commands.setTimezone(zone);
  });

  afterAll(async () => {
    await commands.setTimezone("");
  });

  it("prefills the local date and time", () => {
    expect(toLocalDateTime(stored)).toEqual({ date, time });
  });

  it("keeps the instant when the fields are saved unchanged", () => {
    expect(rescheduledAt(toLocalDateTime(stored), stored)).toBe(stored);
  });

  it("reads changed fields as local time", () => {
    const saved = rescheduledAt({ date, time: "09:15" }, stored);

    expect(toLocalDateTime(saved)).toEqual({ date, time: "09:15" });
  });
});

describe("toInterviewData", () => {
  it("stores the chosen unit contact point as who the interview is with", () => {
    const data = toInterviewData(
      {
        date: "2026-12-18",
        time: "10:00",
        contactPoint: " Grace Hopper ",
        notes: "",
      },
      { applicationId: 9, stageId: 5 },
    );

    expect(data.interviewers).toBe("Grace Hopper");
    expect(data.status).toBe("scheduled");
    expect(new Date(data.scheduled_at).getHours()).toBe(10);
  });

  it("leaves who the interview is with empty when no contact point is chosen", () => {
    const data = toInterviewData(
      { date: "2026-12-18", time: "10:00", contactPoint: "", notes: "" },
      { applicationId: 9, stageId: 5 },
    );

    expect(data.interviewers).toBeNull();
  });
});

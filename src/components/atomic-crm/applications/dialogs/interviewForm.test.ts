import { toInterviewData } from "./interviewForm";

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

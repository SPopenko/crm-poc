import { describe, expect, it } from "vitest";

import { canUpdateVacancy, canWorkVacancy } from "./vacancyRules";

const recruiter = { id: 2, administrator: false };
const admin = { id: 1, administrator: true };

describe("vacancy ownership rules", () => {
  it("lets the working recruiter and an administrator work a vacancy", () => {
    expect(canWorkVacancy({ staff_id: 2 }, recruiter)).toBe(true);
    expect(canWorkVacancy({ staff_id: 3 }, admin)).toBe(true);
  });

  it("stops another recruiter and everyone on an unassigned vacancy from moving candidates", () => {
    expect(canWorkVacancy({ staff_id: 3 }, recruiter)).toBe(false);
    expect(canWorkVacancy({ staff_id: null }, recruiter)).toBe(false);
  });

  it("lets a recruiter take an unassigned vacancy and release their own", () => {
    expect(
      canUpdateVacancy({ staff_id: null }, { staff_id: 2 }, recruiter),
    ).toBe(true);
    expect(
      canUpdateVacancy({ staff_id: 2 }, { staff_id: null }, recruiter),
    ).toBe(true);
  });

  it("stops a recruiter from taking over or handing off a vacancy of another recruiter", () => {
    expect(canUpdateVacancy({ staff_id: 3 }, { staff_id: 2 }, recruiter)).toBe(
      false,
    );
    expect(canUpdateVacancy({ staff_id: 2 }, { staff_id: 3 }, recruiter)).toBe(
      false,
    );
  });

  it("lets an administrator reassign any vacancy", () => {
    expect(canUpdateVacancy({ staff_id: 3 }, { staff_id: 2 }, admin)).toBe(
      true,
    );
  });
});

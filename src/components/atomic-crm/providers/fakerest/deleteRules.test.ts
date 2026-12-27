import { describe, expect, it } from "vitest";

import { ApplyError, submitApplication } from "../../apply/applyClient";
import type { Db } from "./dataGenerator/types";
import { createDataProvider } from "./dataProvider";

const ADMIN = 1;
const RITA = 7;
const OTHER = 8;

const setup = (signedInId: number) =>
  createDataProvider({
    db: {
      configuration: [{ id: 1, config: {} }],
      staff: [
        { id: ADMIN, first_name: "Ada", last_name: "A", administrator: true },
        { id: RITA, first_name: "Rita", last_name: "R", administrator: false },
        { id: OTHER, first_name: "Omar", last_name: "O", administrator: false },
      ],
      units: [{ id: 1, name: "Unit North" }],
      vacancies: [
        { id: 1, title: "Hers", unit_id: 1, staff_id: RITA },
        { id: 2, title: "Not hers", unit_id: 1, staff_id: OTHER },
        { id: 3, title: "Internal", unit_id: 1, status: "active" },
      ],
    } as unknown as Db,
    authProvider: { getIdentity: async () => ({ id: signedInId }) },
    latency: 0,
    silent: true,
  });

describe("who may delete a unit or a vacancy", () => {
  it("stops a recruiter from deleting a unit", async () => {
    const dataProvider = setup(RITA);

    await expect(dataProvider.delete("units", { id: 1 })).rejects.toThrow(
      "Only an administrator can delete a unit",
    );
    await expect(dataProvider.getOne("units", { id: 1 })).resolves.toBeTruthy();
  });

  it("lets an administrator delete a unit", async () => {
    const dataProvider = setup(ADMIN);

    await dataProvider.delete("units", { id: 1 });

    await expect(dataProvider.getOne("units", { id: 1 })).rejects.toThrow();
  });

  it("lets a recruiter delete only the vacancies they work", async () => {
    const dataProvider = setup(RITA);

    await expect(dataProvider.delete("vacancies", { id: 2 })).rejects.toThrow(
      "Only the working recruiter or an administrator can do this",
    );
    await dataProvider.delete("vacancies", { id: 1 });

    await expect(dataProvider.getOne("vacancies", { id: 1 })).rejects.toThrow();
  });
});

describe("public application in demo mode", () => {
  it("refuses an application to a vacancy that is not public", async () => {
    await expect(
      submitApplication(setup(ADMIN), { vacancy_id: 3 } as Parameters<
        typeof submitApplication
      >[1]),
    ).rejects.toEqual(new ApplyError("not_found"));
  });
});

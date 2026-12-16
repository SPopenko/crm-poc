// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildApplyUrl, extractApiKey, shapeVacancy } from "./shape";

describe("extractApiKey", () => {
  it("reads x-api-key", () => {
    expect(extractApiKey(new Headers({ "x-api-key": " vk_abc " }))).toBe(
      "vk_abc",
    );
  });
  it("reads a bearer token", () => {
    expect(extractApiKey(new Headers({ authorization: "Bearer vk_abc" }))).toBe(
      "vk_abc",
    );
  });
  it("returns null when no key is sent", () => {
    expect(extractApiKey(new Headers())).toBeNull();
  });
});

describe("shapeVacancy", () => {
  it("exposes only the public fields and the form URL", () => {
    const vacancy = shapeVacancy(
      {
        id: 7,
        title: "Logistics coordinator",
        position_code: "LOG-12",
        who_can_apply: "Ukrainian and foreign citizens",
        company_id: 3,
        companies: { id: 3, name: "Unit North" },
      },
      "https://app.example.org/crm/",
    );
    expect(vacancy).toEqual({
      id: 7,
      title: "Logistics coordinator",
      unit: { id: 3, name: "Unit North" },
      position_code: "LOG-12",
      who_can_apply: "Ukrainian and foreign citizens",
      apply_url: "https://app.example.org/crm/#/apply?vacancy=7",
    });
  });
});

describe("buildApplyUrl", () => {
  it("does not double the slash of the app URL", () => {
    expect(buildApplyUrl("https://a.example/", 1)).toBe(
      "https://a.example/#/apply?vacancy=1",
    );
  });
});

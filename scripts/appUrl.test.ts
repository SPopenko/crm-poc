import { describe, expect, it } from "vitest";
import { defaultAppUrl, withTrailingSlash } from "./appUrl.ts";

describe("defaultAppUrl", () => {
  it.each([
    "https://github.com/Acme/crm.git",
    "https://github.com/Acme/crm",
    "git@github.com:Acme/crm.git",
    "ssh://git@github.com/Acme/crm.git\n",
  ])("is the GitHub Pages address of %s", (remote) => {
    expect(defaultAppUrl(remote)).toBe("https://acme.github.io/crm/");
  });

  it("is unknown without a GitHub remote", () => {
    expect(defaultAppUrl(undefined)).toBeUndefined();
    expect(defaultAppUrl("")).toBeUndefined();
    expect(defaultAppUrl("https://git.example.com/acme/crm")).toBeUndefined();
  });
});

describe("withTrailingSlash", () => {
  it.each([
    "https://crm.example.com",
    "https://crm.example.com/",
    " https://crm.example.com// ",
  ])("leaves exactly one slash after %j", (url) => {
    expect(withTrailingSlash(url)).toBe("https://crm.example.com/");
  });
});

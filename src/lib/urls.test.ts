import { describe, expect, it } from "vitest";

import { buildMailtoHref, toWebUrl } from "./urls";

describe("buildMailtoHref", () => {
  it("keeps the whole value inside the address", () => {
    expect(buildMailtoHref("ada@example.com")).toBe("mailto:ada@example.com");
    expect(buildMailtoHref("ada@example.com?subject=a&body=b")).toBe(
      "mailto:ada@example.com%3Fsubject%3Da%26body%3Db",
    );
  });
});

describe("toWebUrl", () => {
  it("keeps web and scheme-less addresses", () => {
    expect(toWebUrl(" https://example.com ")).toBe("https://example.com");
    expect(toWebUrl("example.com:8080/a")).toBe("example.com:8080/a");
  });

  it("drops other schemes", () => {
    expect(toWebUrl("ftp://example.com")).toBeUndefined();
    expect(toWebUrl("java\tscript:void(0)")).toBeUndefined();
  });
});

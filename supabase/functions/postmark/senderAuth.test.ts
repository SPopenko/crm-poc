import { describe, expect, it } from "vitest";
import { isSenderAuthenticated, isSingleAuthor } from "./senderAuth.ts";

const tests = (value: string) => ({ Name: "X-Spam-Tests", Value: value });

describe("isSenderAuthenticated", () => {
  it("accepts a signature of the author's domain", () => {
    expect(
      isSenderAuthenticated([tests("DKIM_SIGNED,DKIM_VALID,DKIM_VALID_AU")]),
    ).toBe(true);
  });

  it.each([
    ["no headers", undefined],
    ["no test results", [{ Name: "X-Spam-Status", Value: "No" }]],
    ["a signature of another domain", [tests("DKIM_SIGNED,DKIM_VALID")]],
    ["one failing result among two", [tests("DKIM_VALID_AU"), tests("SPF")]],
  ])("rejects %s", (_, headers) => {
    expect(isSenderAuthenticated(headers)).toBe(false);
  });
});

describe("isSingleAuthor", () => {
  const author = "ann@example.com";

  it("accepts a From header that names the sender only", () => {
    expect(isSingleAuthor(author, author, [])).toBe(true);
    expect(isSingleAuthor('"Ann" <Ann@Example.com>', author, [])).toBe(true);
    expect(isSingleAuthor(`${author} <${author}>`, author, [])).toBe(true);
  });

  it("refuses a From header that names another address too", () => {
    expect(isSingleAuthor(`${author}, bob@example.org`, author, [])).toBe(
      false,
    );
    expect(isSingleAuthor("bob@example.org", author, [])).toBe(false);
    expect(isSingleAuthor(undefined, author, [])).toBe(false);
  });

  it("refuses a second From header", () => {
    expect(
      isSingleAuthor(author, author, [{ Name: "From", Value: author }]),
    ).toBe(false);
  });
});

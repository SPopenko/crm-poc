import { describe, expect, it } from "vitest";
import { isSenderAuthenticated } from "./senderAuth.ts";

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

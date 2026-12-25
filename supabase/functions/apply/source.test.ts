// @vitest-environment node
import { describe, expect, it } from "vitest";
import { senderAddress, senderHeader, senderNetwork } from "./source";

const headers = (values: Record<string, string>) => new Headers(values);

describe("senderAddress", () => {
  it("takes the address set by the platform", () => {
    expect(
      senderAddress(
        headers({
          "x-forwarded-for": "198.51.100.1, 203.0.113.9",
          "cf-connecting-ip": "203.0.113.7",
        }),
      ),
    ).toBe("203.0.113.7");
    expect(
      senderAddress(
        headers({ "x-forwarded-for": "198.51.100.1, 203.0.113.9" }),
      ),
    ).toBe("203.0.113.9");
  });

  it("treats every address of one IPv6 /64 as the same sender", () => {
    const sender = (address: string) =>
      senderAddress(headers({ "cf-connecting-ip": address }));
    expect(sender("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2");
    expect(sender("2001:0DB8:0001:0002:ffff:ffff:ffff:ffff")).toBe(
      "2001:db8:1:2",
    );
    expect(sender("2001:db8::1")).toBe("2001:db8:0:0");
    expect(sender("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("puts a request without any address in one shared bucket", () => {
    expect(senderAddress(headers({}))).toBe("unknown");
  });
});

describe("senderHeader", () => {
  it("trusts the Cloudflare header only on hosted Supabase", () => {
    expect(senderHeader("https://abcdefgh.supabase.co", undefined)).toBe(
      "cf-connecting-ip",
    );
    expect(senderHeader("http://kong:8000", undefined)).toBe("x-forwarded-for");
    expect(senderHeader("http://kong:8000", "X-Real-IP")).toBe("x-real-ip");
  });

  it("ignores a header that does not hold an address", () => {
    expect(
      senderAddress(
        headers({
          "cf-connecting-ip": "anything",
          "x-forwarded-for": "203.0.113.9",
        }),
      ),
    ).toBe("203.0.113.9");
  });
});

describe("senderNetwork", () => {
  it("groups the addresses one owner usually holds", () => {
    expect(senderNetwork("2001:db8:1:2")).toBe("2001:db8:1");
    expect(senderNetwork("203.0.113.9")).toBe("203.0.113");
  });
});

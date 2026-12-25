// @vitest-environment node
import { describe, it, expect } from "vitest";
import { mcpLogin } from "./mcpLogin";

describe("mcpLogin", () => {
  it("connects as the MCP role with a password that is not the database one", () => {
    const login = mcpLogin("postgresql://postgres:s3cret@db:5432/postgres");

    const url = new URL(login.connectionString);
    expect(url.username).toBe("mcp_authenticator");
    expect(url.password).not.toContain("s3cret");
    expect(login.setPasswordSql).not.toContain(url.password);
    expect(login.setPasswordSql).toMatch(
      /^alter role mcp_authenticator password 'SCRAM-SHA-256\$4096:/,
    );
  });

  it("keeps the project suffix of a pooler user name", () => {
    const login = mcpLogin(
      "postgresql://postgres.abcd:s3cret@pooler:6543/postgres",
    );

    expect(new URL(login.connectionString).username).toBe(
      "mcp_authenticator.abcd",
    );
  });
});

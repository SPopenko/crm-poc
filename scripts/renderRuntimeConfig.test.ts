import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  renderDeployedConfig,
  renderRuntimeConfig,
} from "./renderRuntimeConfig.ts";

// Runs the rendered config.js the way the browser does, against a fake window.
const loadConfig = (env: Record<string, string | undefined>) => {
  const fakeWindow: { _atomicCrmConfig?: unknown } = {};
  new Function("window", renderRuntimeConfig(env))(fakeWindow);
  return fakeWindow._atomicCrmConfig;
};

describe("renderRuntimeConfig", () => {
  it("exposes the deployment settings to the app", () => {
    expect(
      loadConfig({
        VITE_SUPABASE_URL: "https://acme.supabase.co",
        VITE_SB_PUBLISHABLE_KEY: "sb_publishable_acme",
        VITE_INBOUND_EMAIL: "crm@inbound.acme.com",
        VITE_GOOGLE_WORKPLACE_DOMAIN: "acme.com",
      }),
    ).toEqual({
      supabaseUrl: "https://acme.supabase.co",
      supabasePublishableKey: "sb_publishable_acme",
      inboundEmail: "crm@inbound.acme.com",
      googleWorkplaceDomain: "acme.com",
    });
  });

  it("ignores a bucket name, which is fixed", () => {
    expect(loadConfig({ VITE_ATTACHMENTS_BUCKET: "files" })).toEqual({});
  });

  it("never writes other environment variables, which may be secrets", () => {
    const script = renderRuntimeConfig({
      VITE_SUPABASE_URL: "https://acme.supabase.co",
      SERVICE_ROLE_KEY: "secret-service-role-key",
      SUPABASE_DB_PASSWORD: "secret-db-password",
    });

    expect(script).not.toContain("secret");
  });

  it("leaves out unset and empty settings", () => {
    expect(
      loadConfig({
        VITE_SUPABASE_URL: "https://acme.supabase.co",
        VITE_INBOUND_EMAIL: "",
      }),
    ).toEqual({ supabaseUrl: "https://acme.supabase.co" });
  });

  it("turns the flags into booleans", () => {
    expect(
      loadConfig({
        VITE_IS_DEMO: "true",
        VITE_DISABLE_EMAIL_PASSWORD_AUTHENTICATION: "false",
      }),
    ).toEqual({ isDemo: true, disableEmailPasswordAuthentication: false });
  });
});

describe("renderDeployedConfig", () => {
  const loadPolicy = (env: Record<string, string | undefined>) => {
    const added: { content?: string }[] = [];
    const fakeDocument = {
      createElement: () => ({}),
      head: { appendChild: (node: { content?: string }) => added.push(node) },
    };
    new Function("window", "document", renderDeployedConfig(env))(
      {},
      fakeDocument,
    );
    return added[0].content;
  };

  it("lets the app call its own Supabase instance and no other", () => {
    expect(loadPolicy({ VITE_SUPABASE_URL: "https://acme.supabase.co/" })).toBe(
      "connect-src 'self' data: blob: https://acme.supabase.co; img-src 'self' data: blob: https:",
    );
  });

  it("allows pictures from a local Supabase instance served over http", () => {
    expect(
      loadPolicy({ VITE_SUPABASE_URL: "http://127.0.0.1:54321" }),
    ).toContain("img-src 'self' data: blob: https: http://127.0.0.1:54321");
  });
});

describe("auth-callback.html", () => {
  it("allows its own inline script by hash", () => {
    const page = readFileSync(
      new URL("../public/auth-callback.html", import.meta.url),
      "utf8",
    );
    const script = page.split("<script>")[1].split("</script>")[0];
    const hash = createHash("sha256").update(script).digest("base64");

    expect(page).toContain(`script-src 'sha256-${hash}'`);
  });
});

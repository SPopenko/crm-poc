import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");

describe("smoke test without SMOKE_ADMIN_PASSWORD", () => {
  it("stops before sending any request", async () => {
    let requests = 0;
    const server = createServer((_request, response) => {
      requests += 1;
      response.end();
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;

    const result = await new Promise<{ code: unknown; stderr: string }>(
      (resolve) => {
        execFile(
          process.execPath,
          [fileURLToPath(new URL("./smoke-test.mjs", import.meta.url))],
          {
            env: {
              ...process.env,
              APP_URL: `http://127.0.0.1:${port}/`,
              SMOKE_ADMIN_EMAIL: "admin@example.com",
              SMOKE_ADMIN_PASSWORD: "",
            },
          },
          (error, _stdout, stderr) => resolve({ code: error?.code, stderr }),
        );
      },
    );
    server.close();

    expect(result.code).toBe(1);
    expect(result.stderr).toContain("SMOKE_ADMIN_PASSWORD");
    expect(requests).toBe(0);
  });

  it("is not run by the workflow, which makes up no password", () => {
    const workflow = read("../.github/workflows/smoke.yml");
    const steps = workflow.split(/\n(?=\s*- (?:name|if|uses):)/);
    const run = steps.find((step) => step.includes("scripts/smoke-test.mjs"));

    expect(run).toContain("if: ${{ env.HAS_SMOKE_ADMIN_PASSWORD }}");
    expect(workflow).toContain(
      "HAS_SMOKE_ADMIN_PASSWORD: ${{ secrets.SMOKE_ADMIN_PASSWORD && 'true' || '' }}",
    );
    expect(workflow).not.toMatch(/openssl rand|SMOKE_ADMIN_PASSWORD=/);
  });
});

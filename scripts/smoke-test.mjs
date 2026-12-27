/* eslint-disable no-console */
// Post-deploy smoke test: drives a deployed Recruiting CRM in a headless browser.
//
//   APP_URL=https://<owner>.github.io/<repo>/ \
//   SMOKE_ADMIN_EMAIL=admin@example.com SMOKE_ADMIN_PASSWORD=... \
//   node scripts/smoke-test.mjs
//
// All three are required: without one it stops before opening a browser.
// On a fresh instance it creates the first (administrator) user with these
// credentials; otherwise it signs in with them. It then creates, reads,
// updates and deletes a candidate, then opens every recruiting page (vacancies,
// candidates, units, submissions, settings) and fails if one of
// them triggers an API error, which is how a frontend deployed ahead of its
// database migration shows up. Screenshots go to SMOKE_OUTPUT_DIR.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const APP_URL = process.env.APP_URL;
const EMAIL = process.env.SMOKE_ADMIN_EMAIL;
const PASSWORD = process.env.SMOKE_ADMIN_PASSWORD;
const OUTPUT_DIR = process.env.SMOKE_OUTPUT_DIR ?? "smoke-results";
const TIMEOUT_MS = 20_000;

if (!APP_URL || !EMAIL || !PASSWORD) {
  console.error(
    "APP_URL, SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD are required",
  );
  process.exit(1);
}

const baseUrl = APP_URL.replace(/\/?$/, "/");
await mkdir(OUTPUT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
// The app opens in Ukrainian by default; the steps below read English labels.
await page.addInitScript(() =>
  globalThis.localStorage.setItem("RaStoreCRM.locale", '"en"'),
);
page.setDefaultTimeout(TIMEOUT_MS);
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});

// Failed Supabase calls (REST views and tables, edge functions) seen by the page.
const apiFailures = [];
page.on("response", (response) => {
  const url = response.url();
  if (
    response.status() >= 400 &&
    (url.includes("/rest/v1/") || url.includes("/functions/v1/"))
  ) {
    apiFailures.push(
      `${response.status()} ${response.request().method()} ${url}`,
    );
  }
});

const step = async (name, fn) => {
  process.stdout.write(`- ${name}... `);
  try {
    await fn();
    console.log("ok");
  } catch (error) {
    console.log("FAILED");
    await page.screenshot({ path: `${OUTPUT_DIR}/failure.png` });
    console.error(`URL: ${page.url()}`);
    console.error("Console errors:", consoleErrors.slice(0, 10));
    throw error;
  }
};

const signIn = async () => {
  const signUpHeading = page.getByText("Create the first user account");
  const signInButton = page.getByRole("button", { name: "Sign in" });
  await signUpHeading.or(signInButton).first().waitFor();

  if (await signUpHeading.isVisible()) {
    console.log("(fresh instance: creating the first user) ");
    await page.getByLabel("First name").fill("Admin");
    await page.getByLabel("Last name").fill("POC");
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Create account" }).click();
  } else {
    await page.getByLabel("Email").fill(EMAIL);
    await page.getByLabel("Password").fill(PASSWORD);
    await signInButton.click();
  }
  await page.getByRole("link", { name: "Dashboard" }).waitFor();
};

const suffix = Date.now().toString(36);
const firstName = `Smoke${suffix}`;

try {
  await step("load app", () => page.goto(baseUrl));
  await step("sign up or sign in", signIn);
  await step("dashboard widgets load", async () => {
    // Open vacancies and recent recommendations read the v1.1 views and the
    // recommendation_letters table: an API error here means a missed migration.
    apiFailures.length = 0;
    await page.goto(`${baseUrl}#/`);
    await page.waitForLoadState("networkidle");
    await page.getByText("Recent recommendations").waitFor();
    if (apiFailures.length) {
      throw new Error(`Dashboard: ${apiFailures.join(", ")}`);
    }
  });
  await page.screenshot({ path: `${OUTPUT_DIR}/1-dashboard.png` });

  await step("create candidate", async () => {
    await page.goto(`${baseUrl}#/candidates/create`);
    // The form fills defaults (e.g. the account manager) from async queries:
    // saving before they resolve fails client-side validation.
    await page.waitForLoadState("networkidle");
    await page.getByLabel("First name").fill(firstName);
    await page.getByLabel("Last name").fill("Test");
    await page.getByLabel("Date of birth").fill("1990-05-01");
    await page.getByLabel("Citizenship").click();
    await page.getByRole("option", { name: "Ukraine" }).click();
    await page.getByRole("button", { name: "Save" }).first().click();
    await page.getByText(`${firstName} Test`).first().waitFor();
  });

  await step("list candidates", async () => {
    await page.goto(`${baseUrl}#/candidates`);
    await page.getByText(`${firstName} Test`).first().waitFor();
  });
  await page.screenshot({ path: `${OUTPUT_DIR}/2-candidates.png` });

  await step("update candidate", async () => {
    await page.getByText(`${firstName} Test`).first().click();
    await page.getByRole("link", { name: "Edit" }).first().click();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Last name").fill("Updated");
    await page.getByRole("button", { name: "Save" }).first().click();
    await page.getByText(`${firstName} Updated`).first().waitFor();
  });

  await step("delete candidate", async () => {
    await page.getByRole("link", { name: "Edit" }).first().click();
    // The delete is undoable: it is sent only once the "undo" toast closes, so
    // wait for the request itself, or the run ends with the record still there.
    const deleted = page.waitForResponse(
      (response) =>
        response.request().method() === "DELETE" &&
        response.url().includes("/rest/v1/candidates"),
    );
    await page.getByRole("button", { name: "Delete" }).first().click();
    // A pointer resting on the toast pauses its timer.
    await page.mouse.move(0, 0);
    const response = await deleted;
    if (!response.ok()) {
      throw new Error(`Delete failed with status ${response.status()}`);
    }
    // Reload so the list comes from the database, not the client cache.
    await page.goto(`${baseUrl}#/candidates`);
    await page.reload();
    await page.getByRole("link", { name: "Create candidate" }).waitFor();
    await page.waitForLoadState("networkidle");
    if (await page.getByText(firstName).count()) {
      throw new Error(`${firstName} is still listed after deletion`);
    }
  });
  await page.screenshot({ path: `${OUTPUT_DIR}/3-after-delete.png` });

  await step("open the recruiting pages", async () => {
    // A recruiter's main screens: each must load without an API error, even
    // on an instance with no data yet.
    const pages = [
      ["vacancies", "Vacancies"],
      ["candidates", "Candidates"],
      ["units", "Units"],
      ["submissions", "Submissions"],
      ["settings", "Settings"],
    ];
    for (const [route, name] of pages) {
      apiFailures.length = 0;
      await page.goto(`${baseUrl}#/${route}`);
      await page.waitForLoadState("networkidle");
      await page.getByRole("link", { name: "Dashboard" }).waitFor();
      if (apiFailures.length) {
        throw new Error(`${name} page: ${apiFailures.join(", ")}`);
      }
      await page.screenshot({ path: `${OUTPUT_DIR}/page-${route}.png` });
    }
  });

  console.log(`Smoke test passed on ${baseUrl}`);
  if (consoleErrors.length) {
    console.log("Console errors:", consoleErrors.slice(0, 10));
  }
} finally {
  await browser.close();
}

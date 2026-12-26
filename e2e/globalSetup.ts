import type { FullConfig } from "@playwright/test";
import { assertLocalDatabase } from "./assertLocalDatabase";

// The app under test has its own settings, which the test process does not
// share: check the config.js it serves before any spec signs in
export default async function globalSetup(config: FullConfig) {
  const configUrl = new URL("/config.js", config.projects[0].use.baseURL);
  const script = await (await fetch(configUrl)).text();
  const supabaseUrl = script.match(/"supabaseUrl":\s*"([^"]+)"/)?.[1];
  if (!supabaseUrl) {
    throw new Error(`No Supabase URL in ${configUrl}: is the e2e app running?`);
  }
  assertLocalDatabase(supabaseUrl, `the app at ${configUrl.host}`);
}

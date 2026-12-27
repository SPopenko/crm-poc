import { input, password, select } from "@inquirer/prompts";
import { execa } from "execa";
import fs from "node:fs";
import { defaultAppUrl, withTrailingSlash } from "./appUrl.ts";

(async () => {
  // The Supabase CLI commands below read the token from the environment
  process.env.SUPABASE_ACCESS_TOKEN ||= await password({
    message:
      "Enter a Supabase access token (create one at https://supabase.com/dashboard/account/tokens):",
    validate: (value) => value.length > 0 || "A token is required",
  });
  await initRemoteProject();
})();

async function initRemoteProject() {
  const projectName = await input({
    message: "Enter the name of the project:",
    default: "Recruiting CRM",
  });
  const databasePassword = await input({
    message: "Enter a database password:",
    default: generatePassword(16),
  });
  const appUrl = await askAppUrl();

  const organizationId = await selectOrganization();

  const region = await selectRegion();

  const projectRef = await createProject({
    projectName,
    databasePassword,
    organizationId,
    region,
  });
  await waitForProjectToBeReady({ projectRef });

  // This also ensures the project is ready
  const { publishableKey } = await fetchApiKeys({
    projectRef,
  });

  await linkProject({
    projectRef,
    databasePassword,
  });

  await setupDatabase({
    databasePassword,
  });

  await storeProjectUrl({ projectRef });

  await setupSupabaseSecrets({
    projectRef,
    publishableKey,
    appUrl,
  });

  await persistSupabaseEnv({
    projectRef,
    publishableKey,
  });

  // Deploy here rather than in the makefile: the token is only set in this process
  await execa("npx", ["supabase", "functions", "deploy"], {
    stdio: "inherit",
  });
}

async function askAppUrl() {
  const { stdout, exitCode } = await execa(
    "git",
    ["remote", "get-url", "origin"],
    { reject: false },
  );
  const answer = await input({
    message: "Enter the public address of the app:",
    default: defaultAppUrl(exitCode === 0 ? stdout : undefined),
    validate: (value) =>
      /^https?:\/\/\S+$/.test(value.trim()) || "Enter an http(s) address",
  });
  return withTrailingSlash(answer);
}

async function createProject({
  projectName,
  databasePassword,
  organizationId,
  region,
}) {
  // Through the API: the CLI only takes the database password as an argument,
  // which other local users can read
  const response = await fetch("https://api.supabase.com/v1/projects", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: projectName,
      organization_slug: organizationId,
      region,
      db_pass: databasePassword,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Failed to create project (${response.status}): ${await response.text()}`,
    );
  }
  return (await response.json()).id;
}

async function selectOrganization() {
  const { stdout: organizationsJson } = await execa(
    "npx",
    ["supabase", "orgs", "list", "--output", "json"],
    {
      stdout: "pipe",
    },
  );

  const organizations = JSON.parse(organizationsJson);

  if (!organizations?.length) {
    throw new Error(
      "No Supabase organization found: create one at https://supabase.com/dashboard first",
    );
  }

  if (organizations.length === 1) {
    return organizations[0].id;
  }

  const selectedOrganizationId = await select({
    message: "Select an organization to create the project in:",
    choices: organizations.map((org) => ({
      name: org.name,
      value: org.id,
    })),
  });

  return selectedOrganizationId;
}

const regions = [
  { value: "us-west-1", name: "West US (North California)" },
  { value: "us-west-2", name: "West US (Oregon)" },
  { value: "us-east-1", name: "East US (North Virginia)" },
  { value: "us-east-2", name: "East US (Ohio)" },
  { value: "ca-central-1", name: "Canada (Central)" },
  { value: "eu-west-1", name: "West EU (Ireland)" },
  { value: "eu-west-2", name: "West Europe (London)" },
  { value: "eu-west-3", name: "West EU (Paris)" },
  { value: "eu-central-1", name: "Central EU (Frankfurt)" },
  { value: "eu-central-2", name: "Central Europe (Zurich)" },
  { value: "eu-north-1", name: "North EU (Stockholm)" },
  { value: "ap-south-1", name: "South Asia (Mumbai)" },
  { value: "ap-southeast-1", name: "Southeast Asia (Singapore)" },
  { value: "ap-northeast-1", name: "Northeast Asia (Tokyo)" },
  { value: "ap-northeast-2", name: "Northeast Asia (Seoul)" },
  { value: "ap-southeast-2", name: "Oceania (Sydney)" },
  { value: "sa-east-1", name: "South America (São Paulo)" },
];

async function selectRegion() {
  const selectedRegion = await select({
    message:
      "Select a region for the project (close to you for best performance):",
    choices: regions.map((region) => ({
      name: region.name,
      value: region.value,
    })),
  });

  return selectedRegion;
}

async function waitForProjectToBeReady({ projectRef }) {
  // eslint-disable-next-line no-console
  console.log("Waiting for project to be ready...");
  const { stdout } = await execa(
    "npx",
    ["supabase", "projects", "list", "--output", "json"],
    {
      stdout: "pipe",
    },
  );

  try {
    // The response is an Array of objects or null if there are no projects
    const matchJSON =
      stdout === null ? "[]" : stdout.match(new RegExp("\\[.*\\]", "s"));
    if (!matchJSON) {
      throw new Error("Invalid JSON output");
    }
    const jsonOuput = JSON.parse(matchJSON[0]);

    const project = jsonOuput.find((project) => project.id === projectRef);
    if (project?.status !== "ACTIVE_HEALTHY") {
      await sleep(1000);
      return waitForProjectToBeReady({ projectRef });
    }
  } catch (e) {
    console.error("Failed to create project");
    console.error(e);
    throw e;
  }
}

let retry = 0;
async function linkProject({ projectRef, databasePassword }) {
  // The password goes through the environment: other local users can read a
  // process's arguments.
  await execa("npx", ["supabase", "link", "--project-ref", projectRef], {
    env: { SUPABASE_DB_PASSWORD: databasePassword },
    stdout: "ignore",
    stderr: "ignore",
  }).catch(() => {
    retry++;
    if (retry === 1) {
      // eslint-disable-next-line no-console
      console.log("Waiting for project to be ready...");
    }
    return sleep(1000).then(() =>
      linkProject({ projectRef, databasePassword }),
    );
  });
}

async function setupDatabase({ databasePassword }) {
  await execa(
    "npx",
    ["supabase", "db", "push", "--linked", "--include-roles", "--include-seed"],
    {
      env: { SUPABASE_DB_PASSWORD: databasePassword },
      stdio: "inherit",
    },
  );
}

async function fetchApiKeys({ projectRef }) {
  let publishableKey = "";
  try {
    const { stdout, exitCode } = await execa(
      "npx",
      [
        "supabase",
        "projects",
        "api-keys",
        "--output",
        "json",
        "--project-ref",
        projectRef,
      ],
      {
        stdout: "pipe",
        stderr: "ignore",
      },
    );
    // If the exitCode is not 0, the command failed most probably because the project is not ready
    if (exitCode === 0) {
      // The response is an Array of objects
      const matchJSON = stdout.match(new RegExp("\\[.*\\]", "s"));
      if (!matchJSON) {
        throw new Error("Invalid JSON output");
      }
      const jsonOutput = JSON.parse(matchJSON[0]);

      // Prioritize the default publishable key, but any publishable key will work.
      publishableKey = jsonOutput.find(
        (key) => key.type === "publishable" && key.name === "default",
      )?.api_key;
      if (!publishableKey) {
        publishableKey = jsonOutput.find(
          (key) => key.type === "publishable",
        )?.api_key;
      }
    }
  } catch (e) {
    console.error("Failed to fetch API keys");
    console.error(e);
    throw e;
  }

  if (publishableKey === "") {
    await sleep(1000);
    return fetchApiKeys({ projectRef });
  }

  return { publishableKey };
}

// File cleanup calls the functions at this address after a change made with a
// service key
async function storeProjectUrl({ projectRef }) {
  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: `select vault.create_secret('https://${projectRef}.supabase.co', 'project_url')
          where not exists (select 1 from vault.secrets where name = 'project_url')`,
      }),
    },
  );
  if (!response.ok) {
    throw new Error(
      `Failed to store the project address (${response.status}): ${await response.text()}`,
    );
  }
}

async function setupSupabaseSecrets({ projectRef, publishableKey, appUrl }) {
  await execa(
    "npx",
    [
      "supabase",
      "secrets",
      "set",
      `SB_PUBLISHABLE_KEY=${publishableKey}`,
      `APP_URL=${appUrl}`,
      "--project-ref",
      projectRef,
    ],
    {
      stdio: "inherit",
    },
  );
}

async function persistSupabaseEnv({ projectRef, publishableKey }) {
  fs.writeFileSync(
    `${process.cwd()}/.env.production.local`,
    `
VITE_SUPABASE_URL=https://${projectRef}.supabase.co
VITE_SB_PUBLISHABLE_KEY=${publishableKey}`,
    { flag: "a" },
  );
}

function generatePassword(length) {
  const password = crypto
    .getRandomValues(new BigUint64Array(4))
    .reduce(
      (prev, curr, index) =>
        (!index ? prev : prev.toString(36)) +
        (index % 2 ? curr.toString(36).toUpperCase() : curr.toString(36)),
    )
    .split("")
    .sort(() => 128 - crypto.getRandomValues(new Uint8Array(1))[0])
    .join("");

  if (length) {
    return password.slice(0, length);
  }

  return password;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

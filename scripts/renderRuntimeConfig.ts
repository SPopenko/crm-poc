// Renders the app's config.js from the VITE_* environment variables. The Vite
// plugin below serves it in dev and writes it in builds; deployments overwrite
// it with:
//
//   node scripts/renderRuntimeConfig.ts dist/config.js
//
// See src/components/atomic-crm/root/config.ts for how the app reads it.

import { writeFileSync } from "node:fs";
import type { Plugin } from "vite";

type Env = Record<string, string | undefined>;

// Written to config.js, which is public: never add a secret here.
const ENV_KEYS = {
  supabaseUrl: "VITE_SUPABASE_URL",
  supabasePublishableKey: "VITE_SB_PUBLISHABLE_KEY",
  isDemo: "VITE_IS_DEMO",
  inboundEmail: "VITE_INBOUND_EMAIL",
  attachmentsBucket: "VITE_ATTACHMENTS_BUCKET",
  googleWorkplaceDomain: "VITE_GOOGLE_WORKPLACE_DOMAIN",
  disableEmailPasswordAuthentication:
    "VITE_DISABLE_EMAIL_PASSWORD_AUTHENTICATION",
};

const BOOLEAN_KEYS = ["isDemo", "disableEmailPasswordAuthentication"];

export const renderRuntimeConfig = (env: Env): string => {
  const config = Object.fromEntries(
    Object.entries(ENV_KEYS)
      // An unset CI variable comes through as "": treat it as unset.
      .filter(([, envName]) => env[envName])
      .map(([key, envName]) => [
        key,
        BOOLEAN_KEYS.includes(key) ? env[envName] === "true" : env[envName],
      ]),
  );
  return `window._atomicCrmConfig = ${JSON.stringify(config, null, 2)};\n`;
};

// Content-Security-Policy of the built app (the dev server injects inline
// scripts, so it has none). This part is the same for every deployment...
export const STATIC_POLICY = [
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// ...and this part depends on the Supabase instance, so config.js adds it
export const deploymentPolicy = (supabaseUrl?: string): string => {
  const origin = supabaseUrl ? new URL(supabaseUrl).origin : "";
  return [
    ["connect-src 'self' data: blob:", origin],
    // https: for unit icons and pictures stored as links
    [
      "img-src 'self' data: blob: https:",
      origin.startsWith("http:") ? origin : "",
    ],
  ]
    .map((directive) => directive.filter(Boolean).join(" "))
    .join("; ");
};

/** config.js as a built app ships it: the settings, then their policy */
export const renderDeployedConfig = (env: Env): string =>
  `${renderRuntimeConfig(env)}
document.head.appendChild(
  Object.assign(document.createElement("meta"), {
    httpEquiv: "Content-Security-Policy",
    content: ${JSON.stringify(deploymentPolicy(env.VITE_SUPABASE_URL))},
  }),
);
`;

export const runtimeConfig = (): Plugin => {
  let env: Env = {};
  let isBuild = false;
  return {
    name: "runtime-config",
    configResolved: (config) => {
      env = config.env;
      isBuild = config.command === "build";
    },
    transformIndexHtml: () =>
      isBuild
        ? [
            {
              tag: "meta",
              attrs: {
                "http-equiv": "Content-Security-Policy",
                content: STATIC_POLICY,
              },
              injectTo: "head-prepend",
            },
          ]
        : [],
    configureServer: (server) => {
      server.middlewares.use("/config.js", (_req, res) => {
        res.setHeader("Content-Type", "text/javascript");
        res.end(renderRuntimeConfig(env));
      });
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "config.js",
        source: renderDeployedConfig(env),
      });
    },
  };
};

if (import.meta.main) {
  const [outFile = "dist/config.js"] = process.argv.slice(2);
  writeFileSync(outFile, renderDeployedConfig(process.env));
  // eslint-disable-next-line no-console
  console.log(`Wrote ${outFile}`);
}

// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  base: "/crm-poc/doc/",
  vite: {
    plugins: [tailwindcss()],
  },
  build: {
    assets: "assets",
  },
  markdown: {
    // Astro >= 6.4 leaves this undefined by default, which the @astrojs/mdx
    // version bundled with Starlight reads as "disabled" (no GFM tables in .mdx)
    gfm: true,
  },
  integrations: [
    starlight({
      title: "Recruiting CRM",
      favicon: "./favicon.svg",
      customCss: ["./src/styles/global.css"],
      social: [
        {
          icon: "github",
          label: "GitHub",
          href: "https://github.com/SPopenko/crm-poc",
        },
      ],
      sidebar: [
        {
          label: "Getting Started",
          link: "/",
        },
        {
          label: "Users Documentation",
          items: [
            "users/dashboard",
            "users/tasks",
            "users/vacancies",
            "users/candidates",
            "users/units",
            "users/global-search",
            "users/import-data",
            "users/merging-candidates",
            "users/preferences",
            "users/user-management",
            "users/settings",
            "users/inbound-email",
            "users/mobile-app",
            "users/mcp-server",
          ],
        },
        {
          label: "Developers Documentation",
          items: [{ autogenerate: { directory: "developers" } }],
        },
      ],
    }),
  ],
});

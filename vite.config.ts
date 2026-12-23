import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// GitHub Pages serves the site from a folder named after the repository.
const base = `${process.env["BASE_PATH"] ?? ""}/`;
/** Pictures in link previews need a full address. */
const site = `${process.env["SITE_URL"] ?? ""}${base}`;

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    { name: "site-address", transformIndexHtml: (html) => html.replaceAll("%SITE%", site) },
  ],
  test: { include: ["src/**/*.test.ts"] },
});

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // GitHub Pages serves the site from a folder named after the repository.
  base: process.env["BASE_PATH"] ? `${process.env["BASE_PATH"]}/` : "/",
  plugins: [react(), tailwindcss()],
  test: { include: ["src/**/*.test.ts"] },
});

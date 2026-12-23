import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import ts from "typescript-eslint";

export default defineConfig([
  globalIgnores(["dist", "engine/target", "test-results", "playwright-report"]),
  js.configs.recommended,
  ...ts.configs.recommended,
  { files: ["**/*.tsx"], ...reactHooks.configs.flat.recommended },
  { files: ["*.config.*", "scripts/*"], languageOptions: { globals: globals.node } },
]);

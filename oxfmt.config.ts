import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    ...(ultracite.ignorePatterns ?? []),
    ".agents/skills/**",
    ".devcontainer/devcontainer-lock.json",
    "skills-lock.json",
    // Release Please generates the package changelog.
    "packages/intl/CHANGELOG.md",
  ],
});

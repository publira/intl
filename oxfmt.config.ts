import path from "node:path";

import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

import releasePleaseConfig from "./release-please-config.json" with { type: "json" };

const releaseConfig: {
  "changelog-path"?: string;
  packages: Record<
    string,
    { "changelog-path"?: string; [option: string]: unknown }
  >;
} = releasePleaseConfig;

export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    ...(ultracite.ignorePatterns ?? []),
    ".agents/skills/**",
    ".devcontainer/devcontainer-lock.json",
    "skills-lock.json",
    // Release Please generates changelogs for the packages in its configuration.
    ...Object.entries(releaseConfig.packages).map(([packagePath, options]) =>
      path.posix.join(
        packagePath,
        options["changelog-path"] ??
          releaseConfig["changelog-path"] ??
          "CHANGELOG.md"
      )
    ),
  ],
});

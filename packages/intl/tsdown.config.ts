import { defineConfig } from "tsdown";

export default defineConfig({
  clean: true,
  dts: true,
  entry: [
    "src/index.ts",
    "src/client.tsx",
    "src/react.ts",
    "src/server.ts",
    "src/validation.ts",
  ],
  format: ["esm"],
  outputOptions: {
    // Mark the published client entry after bundling and any minification.
    postBanner: (chunk) =>
      chunk.isEntry && chunk.name === "client" ? '"use client";' : "",
  },
});

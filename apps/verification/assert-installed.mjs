import assert from "node:assert/strict";
import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageRoot = path.resolve("node_modules/@publira/intl");
assert.equal(await realpath(packageRoot), packageRoot);

const manifest = JSON.parse(
  await readFile(path.resolve(packageRoot, "package.json"), "utf-8")
);
await Promise.all(
  Object.entries(manifest.exports).map(async ([subpath, entry]) => {
    const specifier =
      subpath === "." ? manifest.name : manifest.name + subpath.slice(1);
    const installed = path.resolve(packageRoot, entry.default);
    assert.equal(fileURLToPath(import.meta.resolve(specifier)), installed);
    assert.equal(await realpath(installed), installed);
  })
);

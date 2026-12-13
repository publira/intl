import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [candidate, source] = process.argv.slice(2);
assert.ok(
  candidate && (source === undefined || source === "--registry"),
  "Usage: pnpm test:packed <path-to-tarball> [--registry]"
);
const tarball = path.resolve(candidate);
const integrity = `sha512-${createHash("sha512").update(readFileSync(tarball)).digest("base64")}`;
const fixture = fileURLToPath(
  new URL("../apps/verification/", import.meta.url)
);
const publicRegistry = "https://registry.npmjs.org";
const consumer = realpathSync(
  mkdtempSync(path.join(tmpdir(), "publira-intl-"))
);

const readJson = (file) => JSON.parse(readFileSync(file, "utf-8"));
const runNpm = (...args) =>
  execFileSync("npm", args, { cwd: consumer, stdio: "inherit" });

try {
  for (const entry of [
    "app",
    "playwright.config.ts",
    "tests",
    "tsconfig.json",
  ]) {
    cpSync(path.join(fixture, entry), path.join(consumer, entry), {
      recursive: true,
    });
  }
  const expected = readJson(
    new URL("../packages/intl/package.json", import.meta.url)
  );
  const manifest = readJson(path.join(fixture, "package.json"));
  manifest.dependencies[expected.name] =
    source === "--registry" ? expected.version : `file:${tarball}`;
  const consumerManifest = path.join(consumer, "package.json");
  writeFileSync(consumerManifest, `${JSON.stringify(manifest, null, 2)}\n`);

  runNpm("install", "--no-audit", "--no-fund", `--registry=${publicRegistry}`);
  const packagePath = `node_modules/${expected.name}`;
  const installed = path.join(consumer, packagePath);
  const lockfile = readJson(path.join(consumer, "package-lock.json"));
  assert.equal(lockfile.packages[packagePath].integrity, integrity);
  assert.equal(realpathSync(installed), installed);
  const installedManifest = readJson(path.join(installed, "package.json"));
  assert.equal(installedManifest.name, expected.name);
  assert.equal(installedManifest.version, expected.version);
  assert.deepEqual(installedManifest.exports, expected.exports);
  assert.deepEqual(
    installedManifest.peerDependencies,
    expected.peerDependencies
  );

  const require = createRequire(consumerManifest);
  for (const [entry, targets] of Object.entries(expected.exports)) {
    const specifier = `${expected.name}${entry.slice(1)}`;
    assert.equal(
      require.resolve(specifier),
      path.join(installed, targets.default)
    );
    readFileSync(path.join(installed, targets.types));
  }

  runNpm("run", "build");
  runNpm("run", "test:e2e");
} finally {
  rmSync(consumer, { force: true, recursive: true });
}

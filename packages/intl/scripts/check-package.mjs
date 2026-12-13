import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import ts from "typescript";

import devManifest from "../package.json" with { type: "json" };

const { devDependencies } = devManifest;
const tarball = path.resolve(process.argv[2]);
const consumer = mkdtempSync(path.join(tmpdir(), "publira-intl-package-"));
const packageName = "@publira/intl";
const read = (file) => readFileSync(file, "utf-8");
const runNode = (script, flags = []) =>
  execFileSync(
    process.execPath,
    [...flags, "--input-type=module", "--eval", script],
    {
      cwd: consumer,
      stdio: "inherit",
    }
  );

try {
  const packedFiles = execFileSync("tar", ["-tzf", tarball], {
    encoding: "utf-8",
  })
    .trim()
    .split("\n");
  writeFileSync(path.join(consumer, "package.json"), '{"private":true}\n');
  execFileSync(
    "npm",
    [
      "install",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--no-package-lock",
      tarball,
      `react@${devDependencies.react}`,
      `@types/react@${devDependencies["@types/react"]}`,
    ],
    { cwd: consumer, stdio: "inherit" }
  );

  const installed = path.join(consumer, "node_modules", packageName);
  const manifest = JSON.parse(read(path.join(installed, "package.json")));
  assert.ok(lstatSync(installed).isDirectory());
  assert.equal(manifest.name, packageName);
  assert.ok(!manifest.private);
  for (const range of Object.values(manifest.dependencies)) {
    assert.doesNotMatch(range, /^(?:workspace|file|link|portal):/u);
  }

  const entries = Object.keys(manifest.exports);
  assert.deepEqual(entries.toSorted(), [
    ".",
    "./client",
    "./react",
    "./server",
    "./validation",
  ]);
  const specifier = (entry) => `${packageName}${entry.slice(1)}`;
  const imports = (names) =>
    names.map((entry) => `import "${specifier(entry)}";`).join("\n");
  const runtimeFile = (entry) =>
    path.resolve(installed, manifest.exports[entry].default);
  assert.match(read(runtimeFile("./client")), /^["']use client["'];/u);

  const files = new Set(["LICENSE", "README.md", "package.json"]);
  for (const entry of entries) {
    const pending = new Set([runtimeFile(entry)]);
    for (const file of pending) {
      const packedPath = path.relative(installed, file);
      assert.match(packedPath, /^dist\/[\w-]+\.mjs$/u);
      files.add(packedPath);

      if (entry !== "./server" && entry !== "./validation") {
        assert.notEqual(
          file,
          runtimeFile("./server"),
          `${entry} reaches the server entry`
        );
        assert.notEqual(
          file,
          runtimeFile("./validation"),
          `${entry} reaches build-time validation`
        );
      }
      const { importedFiles } = ts.preProcessFile(read(file), true, true);
      for (const { fileName } of importedFiles) {
        if (fileName.startsWith(".")) {
          pending.add(path.resolve(path.dirname(file), fileName));
        } else {
          assert.ok(
            (entry === "./server" && fileName === "server-only") ||
              ["messageformat", "react", "react/jsx-runtime"].includes(
                fileName
              ),
            `${packedPath} imports ${fileName}`
          );
        }
      }
    }
  }

  runNode(`
    ${imports(entries.filter((entry) => entry !== "./server"))}
    import assert from "node:assert/strict";
    await assert.rejects(import("${specifier("./server")}"), /cannot be imported from a Client Component/);
  `);
  runNode(imports(["./server", "./react"]), ["--conditions=react-server"]);

  const typeProbe = path.join(consumer, "probe.mts");
  writeFileSync(typeProbe, imports(entries));
  const program = ts.createProgram([typeProbe], {
    module: ts.ModuleKind.NodeNext,
    noEmit: true,
    noUncheckedSideEffectImports: true,
    strict: true,
    types: [],
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.deepEqual(
    diagnostics.map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, "\n")
    ),
    []
  );
  for (const { types } of Object.values(manifest.exports)) {
    assert.ok(
      types?.endsWith(".d.mts") &&
        program.getSourceFile(path.resolve(installed, types)),
      `Unresolved declaration ${types}`
    );
  }
  for (const { fileName } of program.getSourceFiles()) {
    if (fileName.startsWith(`${installed}${path.sep}`)) {
      const packedPath = path.relative(installed, fileName);
      assert.match(packedPath, /^dist\/[\w-]+\.d\.mts$/u);
      files.add(packedPath);
    }
  }

  assert.deepEqual(
    packedFiles.toSorted(),
    [...files].toSorted().map((file) => `package/${file}`)
  );
  for (const file of files) {
    assert.ok(
      lstatSync(path.join(installed, file)).isFile(),
      `Expected a regular file at ${file}`
    );
  }
  console.log(
    `Verified ${packedFiles.length} packed files and ${entries.length} exports.`
  );
} finally {
  rmSync(consumer, { force: true, recursive: true });
}

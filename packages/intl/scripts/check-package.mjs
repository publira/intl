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

const packageName = "@publira/intl";
const entrySymbols = {
  ".": ["bindMessages", "formatMessage", "getMessage"],
  "./client": ["createClientMessages"],
  "./react": ["formatRichMessage"],
  "./server": ["createGetMessages", "createMessage", "getClientMessagesProps"],
  "./validation": [
    "catalogMessageError",
    "messageVariables",
    "validateCatalogs",
  ],
};
const specifier = (entry) => packageName + entry.slice(1);
const read = (file) => readFileSync(file, "utf-8");
const tarball = path.resolve(process.argv[2]);
const consumer = mkdtempSync(path.join(tmpdir(), "publira-intl-package-"));

try {
  const packedFiles = execFileSync("tar", ["-tzf", tarball], {
    encoding: "utf-8",
  })
    .trim()
    .split("\n");
  writeFileSync(
    path.join(consumer, "package.json"),
    '{"private":true,"type":"module"}\n'
  );
  const { devDependencies } = devManifest;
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
  assert.equal(manifest.type, "module");
  assert.equal(manifest.license, "Apache-2.0");
  assert.ok(!manifest.private);
  assert.deepEqual(Object.keys(manifest.dependencies).toSorted(), [
    "messageformat",
    "server-only",
  ]);
  assert.deepEqual(Object.keys(manifest.peerDependencies).toSorted(), [
    "next",
    "react",
  ]);
  for (const range of Object.values({
    ...manifest.dependencies,
    ...manifest.peerDependencies,
  })) {
    assert.doesNotMatch(range, /^(?:workspace|file|link|portal|npm):/u);
  }
  const { exports: entries } = manifest;
  assert.deepEqual(
    Object.keys(entries).toSorted(),
    Object.keys(entrySymbols).toSorted()
  );

  const installedFiles = new Set(["LICENSE", "README.md", "package.json"]);
  const runtimePaths = Object.fromEntries(
    Object.entries(entries).map(([entry, conditions]) => {
      assert.deepEqual(Object.keys(conditions), ["types", "default"]);
      assert.match(conditions.default, /^\.\/dist\/[\w-]+\.mjs$/u);
      assert.match(conditions.types, /^\.\/dist\/[\w-]+\.d\.mts$/u);
      return [entry, path.resolve(installed, conditions.default)];
    })
  );
  assert.match(read(runtimePaths["./client"]), /^["']use client["'];/u);

  for (const [entry, entryPath] of Object.entries(runtimePaths)) {
    const allowedImports = new Set(["messageformat"]);
    if (entry === "./client" || entry === "./react") {
      allowedImports.add("react");
      allowedImports.add("react/jsx-runtime");
    }
    if (entry === "./server") {
      allowedImports.add("server-only");
    }

    const pending = [entryPath];
    const visited = new Set();
    for (const file of pending) {
      if (visited.has(file)) {
        continue;
      }
      visited.add(file);
      const packedPath = path.relative(installed, file);
      assert.match(packedPath, /^dist\/[\w-]+\.mjs$/u);
      installedFiles.add(packedPath);

      assert.ok(
        entry === "./server" || file !== runtimePaths["./server"],
        `${entry} reaches the server entry`
      );
      assert.ok(
        entry === "./validation" || file !== runtimePaths["./validation"],
        `${entry} reaches build-time validation`
      );
      const { importedFiles } = ts.preProcessFile(read(file), true, true);
      for (const { fileName } of importedFiles) {
        if (fileName.startsWith("./") || fileName.startsWith("../")) {
          pending.push(path.resolve(path.dirname(file), fileName));
        } else {
          assert.ok(
            allowedImports.has(fileName),
            `${packedPath} imports ${fileName}`
          );
        }
      }
    }
  }

  const runConsumer = (script, flags = []) =>
    execFileSync(
      process.execPath,
      [...flags, "--input-type=module", "--eval", script],
      {
        cwd: consumer,
        stdio: "inherit",
      }
    );

  for (const [entry, symbols] of Object.entries(entrySymbols)) {
    runConsumer(
      `
        import assert from "node:assert/strict";
        import * as api from ${JSON.stringify(specifier(entry))};
        assert.deepEqual(Object.keys(api), ${JSON.stringify(symbols)});
      `,
      entry === "./server" ? ["--conditions=react-server"] : []
    );
  }
  runConsumer('await import("@publira/intl/react")', [
    "--conditions=react-server",
  ]);
  runConsumer(`
    import assert from "node:assert/strict";
    await assert.rejects(import("@publira/intl/server"), /cannot be imported from a Client Component/);
  `);

  const typeProbe = path.join(consumer, "probe.mts");
  writeFileSync(
    typeProbe,
    Object.entries(entrySymbols)
      .map(
        ([entry, symbols]) =>
          `import { ${symbols.join(", ")} } from "${specifier(entry)}";`
      )
      .join("\n")
  );
  const program = ts.createProgram([typeProbe], {
    module: ts.ModuleKind.NodeNext,
    noEmit: true,
    noUncheckedSideEffectImports: true,
    strict: true,
    types: [],
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    diagnostics.length,
    0,
    ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: (file) => file,
      getCurrentDirectory: () => consumer,
      getNewLine: () => "\n",
    })
  );
  for (const { types } of Object.values(entries)) {
    assert.ok(
      program.getSourceFile(path.resolve(installed, types)),
      `Missing declaration ${types}`
    );
  }
  for (const { fileName } of program.getSourceFiles()) {
    if (fileName.startsWith(`${installed}/`)) {
      const packedPath = path.relative(installed, fileName);
      assert.match(packedPath, /^dist\/[\w-]+\.d\.mts$/u);
      installedFiles.add(packedPath);
    }
  }

  for (const file of installedFiles) {
    assert.ok(
      lstatSync(path.join(installed, file)).isFile(),
      `Expected a regular file at ${file}`
    );
  }
  assert.deepEqual(
    packedFiles.toSorted(),
    [...installedFiles].toSorted().map((file) => `package/${file}`)
  );
  console.log(
    `Verified ${packedFiles.length} packed files and ${Object.keys(entries).length} exports.`
  );
} finally {
  rmSync(consumer, { force: true, recursive: true });
}

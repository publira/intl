// Catalog checks adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import { parseCatalogMessage, variablesIn } from "./mf2.js";

export interface CatalogDiagnostic {
  readonly locale: string;
  /** The dotted key. An empty path identifies the catalog root. */
  readonly key: string;
  /** The original path segments distinguish literal dots from nested keys. */
  readonly path: readonly string[];
  readonly code:
    | "invalid-leaf"
    | "invalid-message"
    | "missing-key"
    | "extra-key"
    | "variable-mismatch";
  readonly message: string;
}

interface CatalogLeaf {
  readonly path: readonly string[];
  readonly variables?: readonly string[];
}

const isCatalogObject = (value: unknown): value is Record<string, unknown> => {
  if (value === null || typeof value !== "object") {
    return false;
  }

  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
};

const inspectCatalog = (
  catalog: unknown,
  report: (
    path: readonly string[],
    code: CatalogDiagnostic["code"],
    message: string
  ) => void
): Map<string, CatalogLeaf> | undefined => {
  if (!isCatalogObject(catalog)) {
    report([], "invalid-leaf", "Catalog must be an object");
    return undefined;
  }

  const leaves = new Map<string, CatalogLeaf>();
  const ancestors = new Set<object>();

  const visit = (node: Record<string, unknown>, path: readonly string[]) => {
    ancestors.add(node);
    for (const [name, child] of Object.entries(node)) {
      const childPath = [...path, name];
      if (isCatalogObject(child) && !ancestors.has(child)) {
        visit(child, childPath);
        continue;
      }

      const id = JSON.stringify(childPath);
      leaves.set(id, { path: childPath });
      if (typeof child !== "string") {
        report(childPath, "invalid-leaf", "Leaves must be strings");
        continue;
      }

      const message = parseCatalogMessage(child);
      if (typeof message === "string") {
        report(childPath, "invalid-message", message);
        continue;
      }

      leaves.set(id, {
        path: childPath,
        variables: variablesIn(message).map(({ name: variable }) => variable),
      });
    }
    ancestors.delete(node);
  };

  visit(catalog, []);
  return leaves;
};

const describeVariables = (names: readonly string[]): string =>
  names.map((name) => `$${name}`).join(", ") || "no variables";

/** Check MF2 catalog leaves and compare their keys and variable names to the first locale. */
export const validateCatalogs = (
  catalogs: Readonly<Record<string, unknown>>
): CatalogDiagnostic[] => {
  const diagnostics: CatalogDiagnostic[] = [];
  const locales = Object.keys(catalogs);
  const [referenceLocale] = locales;
  let reference: Map<string, CatalogLeaf> | undefined;

  for (const locale of locales) {
    const report = (
      path: readonly string[],
      code: CatalogDiagnostic["code"],
      message: string
    ) => {
      diagnostics.push({ code, key: path.join("."), locale, message, path });
    };

    const leaves = inspectCatalog(catalogs[locale], report);
    if (locale === referenceLocale) {
      reference = leaves;
      continue;
    }

    if (!(reference && leaves)) {
      continue;
    }

    for (const [id, expected] of reference) {
      const actual = leaves.get(id);
      if (!actual) {
        report(
          expected.path,
          "missing-key",
          `Key is present in ${referenceLocale}`
        );
        continue;
      }

      const { variables } = actual;
      if (
        expected.variables &&
        variables &&
        (expected.variables.length !== variables.length ||
          expected.variables.some((name, index) => name !== variables[index]))
      ) {
        report(
          actual.path,
          "variable-mismatch",
          `Expected ${describeVariables(expected.variables)} from ${referenceLocale}. Found ${describeVariables(variables)}`
        );
      }
    }

    for (const [id, leaf] of leaves) {
      if (!reference.has(id)) {
        report(leaf.path, "extra-key", `Key is absent from ${referenceLocale}`);
      }
    }
  }

  return diagnostics;
};

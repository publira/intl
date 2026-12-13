// Catalog checks adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import {
  isLiteral,
  isVariableRef,
  parseMessage,
  validate,
  visit,
} from "messageformat";
import type { Model } from "messageformat";

// Keep the upstream catalog policy aligned with the default MF2 functions.
const CATALOG_FUNCTIONS = new Set(["integer", "number", "offset", "string"]);

const CATALOG_FUNCTION_LIST = [...CATALOG_FUNCTIONS]
  .map((name) => `:${name}`)
  .join(", ");

const parseCheckedMessage = (source: string): Model.Message => {
  const message = parseMessage(source);
  validate(message);
  return message;
};

const parseCatalogMessage = (source: string): Model.Message | string => {
  try {
    const message = parseCheckedMessage(source);
    return catalogPolicyError(message) ?? message;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

const catalogPolicyError = (message: Model.Message): string | undefined => {
  let problem: string | undefined;
  visit(message, {
    expression: (expression, context) => {
      if (
        problem === undefined &&
        context === "placeholder" &&
        expression.functionRef === undefined &&
        isLiteral(expression.arg)
      ) {
        problem = `'{${expression.arg.value}}' formats to the literal text '${expression.arg.value}'; write '{$${expression.arg.value}}' for a variable or '\\{' / '\\}' for a brace`;
      }
    },
    functionRef: (functionRef) => {
      if (problem === undefined && !CATALOG_FUNCTIONS.has(functionRef.name)) {
        problem = `':${functionRef.name}' is not one of the catalog's functions (${CATALOG_FUNCTION_LIST})`;
      }
    },
  });

  return problem;
};

/** Explain an MF2 syntax, data model, or catalog policy error. */
export const catalogMessageError = (source: string): string | undefined => {
  const result = parseCatalogMessage(source);
  return typeof result === "string" ? result : undefined;
};

/**
 * The Stable functions of LDML 48 whose operand is a number. A variable one of
 * them takes is a number in the values a reader hands the message, so a
 * selector compares it by value and a placeholder formats it in the locale.
 */
const NUMERIC_FUNCTIONS = new Set([
  "currency",
  "integer",
  "number",
  "offset",
  "percent",
]);

/** A variable a message reads from the values it is formatted with. */
export interface MessageVariable {
  readonly name: string;
  /** Whether a numeric function takes the variable as its operand. */
  readonly numeric: boolean;
}

/** List the variables a valid MF2 source reads from its values, in name order. */
export const messageVariables = (source: string): MessageVariable[] =>
  variablesIn(parseCheckedMessage(source));

const variablesIn = (message: Model.Message): MessageVariable[] => {
  const referenced = new Set<string>();
  const numeric = new Set<string>();
  visit(message, {
    functionRef: (functionRef, _context, argument) => {
      if (
        argument !== undefined &&
        isVariableRef(argument) &&
        NUMERIC_FUNCTIONS.has(functionRef.name)
      ) {
        numeric.add(argument.name);
      }
    },
    value: (value) => {
      if (isVariableRef(value)) {
        referenced.add(value.name);
      }
    },
  });

  // A declaration can only read the ones above it, so walking them bottom up
  // carries a number through any chain of locals in one pass.
  const locals = new Set<string>();

  for (const declaration of message.declarations.toReversed()) {
    if (declaration.type !== "local") {
      continue;
    }

    locals.add(declaration.name);
    const { arg, functionRef } = declaration.value;

    if (
      numeric.has(declaration.name) &&
      functionRef === undefined &&
      arg !== undefined &&
      isVariableRef(arg)
    ) {
      numeric.add(arg.name);
    }
  }

  return [...referenced]
    .filter((name) => !locals.has(name))
    .toSorted()
    .map((name) => ({ name, numeric: numeric.has(name) }));
};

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

  const collectLeaves = (
    node: Record<string, unknown>,
    path: readonly string[]
  ) => {
    ancestors.add(node);
    for (const [name, child] of Object.entries(node)) {
      const childPath = [...path, name];
      if (isCatalogObject(child) && !ancestors.has(child)) {
        collectLeaves(child, childPath);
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

  collectLeaves(catalog, []);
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

// Adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import {
  isLiteral,
  isVariableRef,
  MessageFormat,
  MessageResolutionError,
  parseMessage,
  validate,
  visit,
} from "messageformat";
import type { Model } from "messageformat";

/** Values available to MessageFormat 2 variable references. */
export type MessageValues = Record<string, bigint | number | string>;

const FORMAT_OPTIONS = { bidiIsolation: "none" } as const;

// Reuse parsed formatters and bound the cache for caller-supplied source.
const MAX_FORMATTERS = 1024;
const formatters = new Map<string, MessageFormat>();

export const formatterFor = (locale: string, source: string): MessageFormat => {
  // The same source formats differently in another locale, so the key carries
  // both. A BCP 47 tag holds only letters, digits and hyphens, so the first
  // space ends it whatever the source contains.
  const key = `${locale} ${source}`;
  const cached = formatters.get(key);

  if (cached) {
    return cached;
  }

  const formatter = new MessageFormat(locale, source, FORMAT_OPTIONS);

  if (formatters.size >= MAX_FORMATTERS) {
    formatters.clear();
  }

  formatters.set(key, formatter);

  return formatter;
};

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

export const parseCatalogMessage = (source: string): Model.Message | string => {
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

export const variablesIn = (message: Model.Message): MessageVariable[] => {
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

const reportFormatError = (cause: unknown) => {
  if (
    cause instanceof MessageResolutionError &&
    cause.type === "unresolved-variable"
  ) {
    return;
  }

  console.warn(cause);
};

/** Format MF2 source in a BCP 47 locale. An unresolved variable renders as `{$name}`. */
export const formatMessageSource = (
  source: string,
  locale: string,
  values?: MessageValues
): string => formatterFor(locale, source).format(values, reportFormatError);

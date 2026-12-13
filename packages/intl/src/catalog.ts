// Adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import { formatMessageSource } from "./mf2.js";
import type { MessageValues } from "./mf2.js";

/** A nested catalog whose leaves are MF2 source strings. */
export interface MessageTree {
  readonly [key: string]: MessageTree | string;
}

/** The dotted string-leaf keys of a catalog. */
export type MessageKey<T> = Exclude<MessageKeys<T>, "">;

type MessageKeys<T> = T extends MessageTree
  ? string extends keyof T
    ? string
    : {
        [K in keyof T & (string | number)]: T[K] extends string
          ? `${K}`
          : `${K}.${MessageKeys<T[K]>}`;
      }[keyof T & (string | number)]
  : never;

type CatalogShape<T> = T extends string
  ? string
  : {
      [K in keyof T]-?: [
        Pick<T, K> extends Required<Pick<T, K>> ? "required" : "optional",
        CatalogShape<T[K]>,
      ];
    };

/** Accept a catalog with the same nested keys as the source catalog. */
export type ExactCatalog<Candidate, Source> = [Candidate, Source] extends [
  MessageTree,
  MessageTree,
]
  ? [CatalogShape<Candidate>] extends [CatalogShape<Source>]
    ? [CatalogShape<Source>] extends [CatalogShape<Candidate>]
      ? Candidate
      : never
    : never
  : never;

const lookupMessage = (
  catalog: MessageTree,
  key: string
): string | undefined => {
  const exact = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
  if (typeof exact === "string") {
    return exact;
  }

  // Try each own namespace prefix, starting with the first path segment.
  for (
    let dot = key.indexOf(".");
    dot !== -1;
    dot = key.indexOf(".", dot + 1)
  ) {
    const prefix = key.slice(0, dot);
    const branch = Object.hasOwn(catalog, prefix) ? catalog[prefix] : undefined;
    if (branch && typeof branch === "object") {
      const source = lookupMessage(branch, key.slice(dot + 1));
      if (source !== undefined) {
        return source;
      }
    }
  }

  return undefined;
};

const readMessage = (catalog: MessageTree, key: string): string | undefined =>
  key === "" ? undefined : lookupMessage(catalog, key);

const isProduction = (): boolean => {
  // Browser bundlers can substitute the environment value without a process global.
  try {
    return process.env.NODE_ENV === "production";
  } catch {
    return false;
  }
};

/** Format a source string in an explicit BCP 47 locale. */
export const formatMessage = (
  source: string,
  locale: string,
  values?: MessageValues
): string => {
  try {
    return formatMessageSource(source, locale, values);
  } catch (error) {
    if (isProduction()) {
      return source;
    }

    throw error;
  }
};

/** Look up and format a message. An unknown key is returned in production and throws otherwise. */
export const getMessage = (
  catalog: MessageTree,
  locale: string,
  key: string,
  values?: MessageValues
): string => {
  const source = readMessage(catalog, key);
  if (source !== undefined) {
    return formatMessage(source, locale, values);
  }

  if (isProduction()) {
    return key;
  }

  throw new Error(`Unknown message key: ${key}`);
};

export interface MessageAccessor<TCatalog, TLocale extends string = string> {
  (key: MessageKey<TCatalog>, values?: MessageValues): string;
  readonly locale: TLocale;
  /** Read the raw MF2 source. An absent key returns undefined. */
  readonly getSource: (key: MessageKey<TCatalog>) => string | undefined;
}

/** Bind a catalog and formatting locale into a typed message accessor. */
export const bindMessages = <
  TCatalog extends MessageTree,
  TLocale extends string,
>(
  catalog: TCatalog,
  locale: TLocale
): MessageAccessor<TCatalog, TLocale> =>
  Object.freeze(
    Object.assign(
      (key: MessageKey<TCatalog>, values?: MessageValues) =>
        getMessage(catalog, locale, key, values),
      {
        getSource: (key: MessageKey<TCatalog>) => readMessage(catalog, key),
        locale,
      }
    )
  );

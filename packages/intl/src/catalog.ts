// Adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import { formatMessageSource } from "./mf2.js";
import type { MessageValues } from "./mf2.js";

/** A nested catalog whose leaves are MF2 source strings. */
export interface MessageTree {
  readonly [key: string]: MessageTree | string;
}

/** The dotted string-leaf keys of a catalog. */
export type MessageKey<T> = T extends MessageTree
  ? string extends keyof T
    ? string
    : {
        [K in keyof T & (string | number)]: T[K] extends string
          ? `${K}`
          : `${K}.${MessageKey<T[K]>}`;
      }[keyof T & (string | number)]
  : never;

type CatalogShape<T> = T extends string
  ? string
  : { [K in keyof T]: CatalogShape<T[K]> };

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
  if (key === "") {
    return undefined;
  }

  const exact = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
  if (typeof exact === "string") {
    return exact;
  }

  let current: MessageTree | string | undefined = catalog;

  for (const part of key.split(".")) {
    if (
      current === undefined ||
      typeof current !== "object" ||
      !Object.hasOwn(current, part)
    ) {
      return undefined;
    }

    current = current[part];
  }

  return typeof current === "string" ? current : undefined;
};

const isProduction = (): boolean =>
  typeof process !== "undefined" && process.env.NODE_ENV === "production";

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
  const source = lookupMessage(catalog, key);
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
        getSource: (key: MessageKey<TCatalog>) => lookupMessage(catalog, key),
        locale,
      }
    )
  );

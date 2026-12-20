import { formatMessage, isProduction } from "./format.js";
import type { MessageValues } from "./format.js";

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

/** The dotted branch paths of a catalog. */
export type MessageNamespace<T> = Exclude<MessageNamespaces<T>, "">;

type MessageNamespaces<T> = T extends MessageTree
  ? string extends keyof T
    ? string
    : {
        [K in keyof T & (string | number)]: T[K] extends MessageTree
          ? `${K}` | `${K}.${MessageNamespaces<T[K]>}`
          : never;
      }[keyof T & (string | number)]
  : never;

type MessageNamespaceCatalog<
  T,
  TNamespace extends string,
> = T extends MessageTree
  ? string extends keyof T
    ? MessageTree
    : {
        [K in keyof T & (string | number)]: T[K] extends MessageTree
          ? TNamespace extends `${K}`
            ? T[K]
            : TNamespace extends `${K}.${infer Rest}`
              ? MessageNamespaceCatalog<T[K], Rest>
              : never
          : never;
      }[keyof T & (string | number)]
  : never;

type NamespacesWithKey<
  T,
  TNamespace extends string,
  TKey extends string,
> = TNamespace extends string
  ? TKey extends MessageKey<MessageNamespaceCatalog<T, TNamespace>>
    ? TNamespace
    : never
  : never;

/** A flat catalog of relative keys available in every possible selected namespace. */
export type ScopedMessageCatalog<T, TNamespace extends string> = {
  [
    K in MessageKey<MessageNamespaceCatalog<T, TNamespace>> as [
      TNamespace,
    ] extends [NamespacesWithKey<T, TNamespace, K>]
      ? K
      : never
  ]: string;
};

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

const lookupCatalog = <T>(
  catalog: MessageTree,
  key: string,
  read: (value: MessageTree | string | undefined) => T | undefined
): T | undefined => {
  const exact = Object.hasOwn(catalog, key) ? catalog[key] : undefined;
  const result = read(exact);
  if (result !== undefined) {
    return result;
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
      const nested = lookupCatalog(branch, key.slice(dot + 1), read);
      if (nested !== undefined) {
        return nested;
      }
    }
  }

  return undefined;
};

const readMessage = (catalog: MessageTree, key: string): string | undefined =>
  key === ""
    ? undefined
    : lookupCatalog(catalog, key, (value) =>
        typeof value === "string" ? value : undefined
      );

const formatSource = (
  source: string | undefined,
  locale: string,
  key: string,
  values?: MessageValues
): string => {
  if (source !== undefined) {
    return formatMessage(source, locale, values);
  }

  if (isProduction()) {
    return key;
  }

  throw new Error(`Unknown message key: ${key}`);
};

/** Look up and format a message. An unknown key is returned in production and throws otherwise. */
export const getMessage = (
  catalog: MessageTree,
  locale: string,
  key: string,
  values?: MessageValues
): string => formatSource(readMessage(catalog, key), locale, key, values);

export interface MessageAccessor<TCatalog, TLocale extends string = string> {
  (key: MessageKey<TCatalog>, values?: MessageValues): string;
  readonly locale: TLocale;
  /** Read the raw MF2 source. An absent key returns undefined. */
  readonly getSource: (key: MessageKey<TCatalog>) => string | undefined;
}

const createMessageAccessor = <TCatalog, TLocale extends string>(
  getSource: MessageAccessor<TCatalog, TLocale>["getSource"],
  locale: TLocale
): MessageAccessor<TCatalog, TLocale> =>
  Object.freeze(
    Object.assign(
      (key: MessageKey<TCatalog>, values?: MessageValues) =>
        formatSource(getSource(key), locale, key, values),
      { getSource, locale }
    )
  );

/** Bind a catalog and formatting locale into a typed message accessor. */
export const bindMessages = <
  TCatalog extends MessageTree,
  TLocale extends string,
>(
  catalog: TCatalog,
  locale: TLocale
): MessageAccessor<TCatalog, TLocale> =>
  createMessageAccessor<TCatalog, TLocale>(
    (key) => readMessage(catalog, key),
    locale
  );

export const bindScopedMessages = <TLocale extends string>(
  catalog: MessageTree,
  locale: TLocale,
  namespace: string
): MessageAccessor<MessageTree, TLocale> =>
  createMessageAccessor<MessageTree, TLocale>(
    (key) =>
      lookupCatalog(catalog, namespace, (branch) =>
        branch && typeof branch === "object"
          ? readMessage(branch, key)
          : undefined
      ),
    locale
  );

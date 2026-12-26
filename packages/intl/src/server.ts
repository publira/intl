import "server-only";
import { bindMessages, bindScopedMessages } from "./catalog.js";
import type {
  MessageAccessor,
  MessageKey,
  MessageNamespace,
  MessageTree,
  ScopedMessageCatalog,
} from "./catalog.js";
import type { MessageValues } from "./format.js";

interface LoadedCatalog {
  readonly catalog: MessageTree;
  readonly locale: string;
}

/** Prepare client provider props from an explicit catalog selection. */
export const getClientMessagesProps = <
  TLocale extends string,
  TCatalog extends MessageTree = never,
>(
  locale: TLocale,
  messages:
    | TCatalog
    | ((locale: TLocale) => TCatalog | Promise<TCatalog>)
    | null = null
) => ({
  locale,
  messages: typeof messages === "function" ? messages(locale) : messages,
});

/** Select a catalog branch, and optionally a locale that bypasses the resolver. */
export interface ScopedMessagesOptions<
  TNamespace extends string,
  TLocale extends string,
> {
  readonly locale?: TLocale;
  readonly namespace: TNamespace;
}

/** Load a catalog and bind it, or one of its namespaces, to its formatting locale. */
export interface GetMessages<
  TCatalog extends MessageTree,
  TLocale extends string,
  TFormattingLocale extends string,
> {
  <TNamespace extends MessageNamespace<TCatalog>>(
    options: ScopedMessagesOptions<TNamespace, TLocale>
  ): Promise<
    MessageAccessor<
      ScopedMessageCatalog<TCatalog, TNamespace>,
      TFormattingLocale
    >
  >;
  // Keep this signature last: createMessage infers its key and locale types from it.
  (locale?: TLocale): Promise<MessageAccessor<TCatalog, TFormattingLocale>>;
}

/** Create an accessor that loads the selected catalog for each call. */
export const createGetMessages = <
  TLocale extends string,
  TLoadResult extends Promise<LoadedCatalog>,
>(
  load: (locale: TLocale) => TLoadResult,
  resolveLocale: () => Promise<TLocale>
): GetMessages<
  Awaited<TLoadResult>["catalog"],
  TLocale,
  Awaited<TLoadResult>["locale"]
> => {
  type TCatalog = Awaited<TLoadResult>["catalog"];
  type TFormattingLocale = Awaited<TLoadResult>["locale"];

  function getMessages<TNamespace extends MessageNamespace<TCatalog>>(
    options: ScopedMessagesOptions<TNamespace, TLocale>
  ): Promise<
    MessageAccessor<
      ScopedMessageCatalog<TCatalog, TNamespace>,
      TFormattingLocale
    >
  >;
  function getMessages(
    locale?: TLocale
  ): Promise<MessageAccessor<TCatalog, TFormattingLocale>>;
  async function getMessages(
    selection?: TLocale | ScopedMessagesOptions<string, TLocale>
  ): Promise<MessageAccessor<MessageTree, TFormattingLocale>> {
    const scope = typeof selection === "string" ? undefined : selection;
    const locale = typeof selection === "string" ? selection : scope?.locale;
    const { catalog, locale: formattingLocale } = await load(
      locale ?? (await resolveLocale())
    );

    return scope?.namespace === undefined
      ? bindMessages<MessageTree, TFormattingLocale>(catalog, formattingLocale)
      : bindScopedMessages<TFormattingLocale>(
          catalog,
          formattingLocale,
          scope.namespace
        );
  }

  return getMessages;
};

export interface MessageProps<TKey extends string, TLocale extends string> {
  readonly locale?: TLocale;
  readonly message: TKey;
  readonly values?: MessageValues;
}

/** Create an async Server Component that renders a single translated string. */
export const createMessage = <TKey extends string, TLocale extends string>(
  getMessages: (
    locale?: TLocale
  ) => Promise<(key: TKey, values?: MessageValues) => string>
): ((props: MessageProps<TKey, TLocale>) => Promise<string>) =>
  async function Message({ locale, message, values }) {
    const t = await getMessages(locale);
    return t(message, values);
  };

/** Create an app's server translation accessor and Message component. */
export const createServerMessages = <
  TLocale extends string,
  TLoadResult extends Promise<LoadedCatalog>,
>(
  load: (locale: TLocale) => TLoadResult,
  resolveLocale: () => Promise<TLocale>
): {
  getMessages: ReturnType<typeof createGetMessages<TLocale, TLoadResult>>;
  Message: ReturnType<
    typeof createMessage<MessageKey<Awaited<TLoadResult>["catalog"]>, TLocale>
  >;
} => {
  const getMessages = createGetMessages(load, resolveLocale);
  return { getMessages, Message: createMessage(getMessages) };
};

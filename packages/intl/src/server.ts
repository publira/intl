import "server-only";
import { bindMessages } from "./catalog.js";
import type { MessageAccessor, MessageKey, MessageTree } from "./catalog.js";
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

/** Create an accessor that loads the selected catalog for each call. */
export const createGetMessages = <
  TLocale extends string,
  TLoadResult extends Promise<LoadedCatalog>,
>(
  load: (locale: TLocale) => TLoadResult,
  resolveLocale: () => Promise<TLocale>
): ((
  locale?: TLocale
) => Promise<
  MessageAccessor<
    Awaited<TLoadResult>["catalog"],
    Awaited<TLoadResult>["locale"]
  >
>) =>
  async function getMessages(locale) {
    const { catalog, locale: formattingLocale } = await load(
      locale ?? (await resolveLocale())
    );

    return bindMessages<
      Awaited<TLoadResult>["catalog"],
      Awaited<TLoadResult>["locale"]
    >(catalog, formattingLocale);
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

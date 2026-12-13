"use client";

import { createContext, use, useContext } from "react";
import type { ReactNode } from "react";

import { bindMessages } from "./catalog.js";
import type { MessageAccessor, MessageTree } from "./catalog.js";

export interface ClientMessagesProviderProps<
  TCatalog extends MessageTree,
  TLocale extends string = string,
> {
  readonly children: ReactNode;
  readonly locale: TLocale;
  readonly messages?: TCatalog | PromiseLike<TCatalog> | null;
}

const isThenable = <TCatalog extends MessageTree>(
  messages: TCatalog | PromiseLike<TCatalog>
): messages is PromiseLike<TCatalog> => typeof messages.then === "function";

/** Create the provider and hooks for an app's selected client catalog. */
export const createClientMessages = <
  TCatalog extends MessageTree = never,
  TLocale extends string = string,
>() => {
  const LocaleContext = createContext<TLocale | null>(null);
  const MessagesContext = createContext<
    TCatalog | PromiseLike<TCatalog> | null
  >(null);

  const useClientLocale = (): TLocale => {
    const locale = useContext(LocaleContext);
    if (locale === null) {
      throw new Error("Client locale requires a ClientMessagesProvider.");
    }
    return locale;
  };

  const useClientMessages = (): MessageAccessor<TCatalog, TLocale> => {
    const locale = useClientLocale();
    const messages = useContext(MessagesContext);
    if (messages === null) {
      throw new Error(
        "Client messages require a catalog in ClientMessagesProvider."
      );
    }

    const catalog = isThenable(messages) ? use(messages) : messages;
    return bindMessages(catalog, locale);
  };

  const ClientMessagesProvider = ({
    children,
    locale,
    messages = null,
  }: ClientMessagesProviderProps<TCatalog, TLocale>): ReactNode => (
    <LocaleContext value={locale}>
      <MessagesContext value={messages}>{children}</MessagesContext>
    </LocaleContext>
  );

  return { ClientMessagesProvider, useClientLocale, useClientMessages };
};

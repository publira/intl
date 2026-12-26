import type { ReactNode } from "react";
import { expectTypeOf } from "vitest";

import { formatRichMessage } from "../src/react.js";
import {
  createGetMessages,
  createMessage,
  createServerMessages,
} from "../src/server.js";

const loaders = {
  de: () =>
    Promise.resolve({
      catalog: { nav: { home: "Startseite" } },
      locale: "de-DE" as const,
    }),
  us: () =>
    Promise.resolve({
      catalog: { nav: { home: "Home" } },
      locale: "en-US" as const,
    }),
};
type RouteLocale = keyof typeof loaders;

const getMessages = createGetMessages(
  (locale) => loaders[locale](),
  (): Promise<RouteLocale> => Promise.resolve("us")
);
const Message = createMessage(getMessages);

const t = await getMessages();
expectTypeOf(t("nav.home")).toEqualTypeOf<string>();
expectTypeOf(t.getSource("nav.home")).toEqualTypeOf<string | undefined>();
expectTypeOf(t.locale).toEqualTypeOf<"de-DE" | "en-US">();
expectTypeOf(Message({ message: "nav.home" })).toEqualTypeOf<Promise<string>>();
expectTypeOf(Message({ locale: "de", message: "nav.home" })).toEqualTypeOf<
  Promise<string>
>();

// @ts-expect-error Only known catalog keys can be formatted.
t("nav.missing");
// @ts-expect-error Source access uses the same key type.
t.getSource("nav.missing");
// @ts-expect-error Explicit locales are keys of the app's import map.
await getMessages("de-DE");
// @ts-expect-error The server component uses the same key type.
await Message({ message: "nav.missing" });
// @ts-expect-error The server component uses the same locale type.
await Message({ locale: "de-DE", message: "nav.home" });

const server = createServerMessages(
  (locale) => loaders[locale](),
  (): Promise<RouteLocale> => Promise.resolve("us")
);

expectTypeOf(server.getMessages).toEqualTypeOf<typeof getMessages>();
expectTypeOf(server.Message).toEqualTypeOf<typeof Message>();

const catalog = {
  cart: { profile: { label: "Profile" }, title: "Cart" },
  receipt: { title: "Receipt" },
};
const { getMessages: getScopedMessages } = createServerMessages(
  (_locale: RouteLocale) => Promise.resolve({ catalog, locale: "en-US" }),
  (): Promise<RouteLocale> => Promise.resolve("us")
);

const cart = await getScopedMessages({ namespace: "cart" });
expectTypeOf(cart("profile.label")).toEqualTypeOf<string>();
expectTypeOf(cart.getSource("title")).toEqualTypeOf<string | undefined>();
expectTypeOf(formatRichMessage(cart, "title", {})).toEqualTypeOf<ReactNode>();

const profile = await getScopedMessages({
  locale: "de",
  namespace: "cart.profile",
});
expectTypeOf(profile("label")).toEqualTypeOf<string>();

const nav = await getMessages({ namespace: "nav" });
expectTypeOf(nav("home")).toEqualTypeOf<string>();
expectTypeOf(nav.locale).toEqualTypeOf<"de-DE" | "en-US">();

// @ts-expect-error The namespace must be a branch of the catalog.
await getScopedMessages({ namespace: "missing" });
// @ts-expect-error A leaf cannot be a namespace.
await getScopedMessages({ namespace: "cart.title" });
// @ts-expect-error Explicit locales are typed the same way with a namespace.
await getScopedMessages({ locale: "de-DE", namespace: "cart" });
// @ts-expect-error Scoped keys are relative to the selected branch.
cart("cart.title");
// @ts-expect-error Sources use the same relative leaf keys.
cart.getSource("profile");
// @ts-expect-error Rich messages use the same scope as plain messages.
formatRichMessage(profile, "title", {});

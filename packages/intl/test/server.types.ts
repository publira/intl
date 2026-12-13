import { expectTypeOf } from "vitest";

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

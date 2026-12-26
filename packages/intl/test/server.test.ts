import { setImmediate } from "node:timers/promises";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { formatRichMessage } from "../src/react.js";
import {
  createGetMessages,
  createMessage,
  createServerMessages,
  getClientMessagesProps,
} from "../src/server.js";

vi.mock("server-only", () => ({}));

const english = {
  catalog: { greeting: "Hello, {$name}!", total: "{$amount :number}" },
  locale: "en-US",
} as const;

const german = {
  catalog: { greeting: "Hallo, {$name}!", total: "{$amount :number}" },
  locale: "de-DE",
} as const;

type RouteLocale = "us" | "de";

describe("getClientMessagesProps", () => {
  it("passes only the locale and a null catalog marker for a locale-only provider", () => {
    const props = getClientMessagesProps(german.locale);

    expect(JSON.stringify(props)).toBe('{"locale":"de-DE","messages":null}');
  });

  it("passes the selected locale and the explicitly projected catalog", () => {
    const { greeting } = german.catalog;
    const props = getClientMessagesProps(german.locale, { greeting });

    expect(props).toStrictEqual({ locale: "de-DE", messages: { greeting } });
  });

  it("starts the server loader for the selected locale and passes only its result", async () => {
    const catalogs = { "de-DE": german.catalog, "en-US": english.catalog };
    const load = vi.fn(async (locale: keyof typeof catalogs) => {
      await setImmediate();
      const { greeting } = catalogs[locale];
      return { greeting };
    });
    const props = getClientMessagesProps(german.locale, load);

    expect(load).toHaveBeenCalledExactlyOnceWith("de-DE");
    expect(props).toStrictEqual({
      locale: "de-DE",
      messages: expect.any(Promise),
    });

    await expect(props.messages).resolves.toStrictEqual({
      greeting: german.catalog.greeting,
    });
  });
});

describe("createGetMessages", () => {
  it("renders a rich message from the loaded server catalog without loading it again", async () => {
    const load = vi.fn(() =>
      Promise.resolve({
        catalog: { help: "{#link}Hilfe{/link} lesen." },
        locale: "de-DE",
      })
    );
    const getMessages = createGetMessages(load, () => Promise.resolve("de"));
    const t = await getMessages();

    expect(
      renderToStaticMarkup(
        formatRichMessage(t, "help", {
          link: (children) => createElement("a", { href: "/help" }, children),
        })
      )
    ).toBe('<a href="/help">Hilfe</a> lesen.');
    expect(t("help")).toBe("Hilfe lesen.");
    expect(load).toHaveBeenCalledExactlyOnceWith("de");
  });

  it("resolves the current route and uses the loaded catalog's formatting locale", async () => {
    const loaders = {
      de: vi.fn(() => Promise.resolve(german)),
      us: vi.fn(() => Promise.resolve(english)),
    };
    const resolveLocale = vi.fn((): Promise<RouteLocale> =>
      Promise.resolve("de")
    );
    const load = vi.fn((locale: RouteLocale) => loaders[locale]());
    const getMessages = createGetMessages(load, resolveLocale);

    const t = await getMessages();

    expect(resolveLocale).toHaveBeenCalledExactlyOnceWith();
    expect(load).toHaveBeenCalledExactlyOnceWith("de");
    expect(loaders.de).toHaveBeenCalledOnce();
    expect(loaders.us).not.toHaveBeenCalled();
    expect(t("greeting", { name: "Ada" })).toBe("Hallo, Ada!");
    expect(t("total", { amount: 1234.5 })).toBe("1.234,5");
    expect(t.locale).toBe("de-DE");
    expect(t.getSource("greeting")).toBe("Hallo, {$name}!");
    expect(loaders.de).toHaveBeenCalledOnce();
  });

  it("bypasses locale resolution when given a locale", async () => {
    const loaders = {
      de: vi.fn(() => Promise.resolve(german)),
      us: vi.fn(() => Promise.resolve(english)),
    };
    const resolveLocale = vi.fn((): Promise<RouteLocale> =>
      Promise.resolve("de")
    );
    const getMessages = createGetMessages(
      (locale) => loaders[locale](),
      resolveLocale
    );

    const t = await getMessages("us");

    expect(resolveLocale).not.toHaveBeenCalled();
    expect(loaders.us).toHaveBeenCalledOnce();
    expect(loaders.de).not.toHaveBeenCalled();
    expect(t("total", { amount: 1234.5 })).toBe("1,234.5");
  });

  it("keeps interleaved requests bound to their own catalogs", async () => {
    const loaders = {
      de: () => Promise.resolve(german),
      us: async () => {
        await setImmediate();
        return english;
      },
    };
    const resolveLocale = vi
      .fn<() => Promise<RouteLocale>>()
      .mockResolvedValueOnce("us")
      .mockResolvedValueOnce("de");
    const load = vi.fn((locale: RouteLocale) => loaders[locale]());
    const getMessages = createGetMessages(load, resolveLocale);

    const finished = vi.fn();
    const first = getMessages().then((t) => {
      finished(t.locale);
      return t;
    });
    const second = getMessages().then((t) => {
      finished(t.locale);
      return t;
    });
    const [us, de] = await Promise.all([first, second]);

    expect(load.mock.calls).toEqual([["us"], ["de"]]);
    expect(finished.mock.calls).toEqual([["de-DE"], ["en-US"]]);
    expect(us("greeting", { name: "Ada" })).toBe("Hello, Ada!");
    expect(de("greeting", { name: "Ada" })).toBe("Hallo, Ada!");
    expect(us.locale).toBe("en-US");
    expect(de.locale).toBe("de-DE");
  });
});

describe("createGetMessages with a namespace", () => {
  const catalogs = {
    de: {
      catalog: {
        cart: {
          profile: {
            help: "{#link}Hilfe{/link} für {$name}",
            total: "Summe: {$amount :number}",
          },
          title: "Warenkorb",
        },
        title: "Startseite",
      },
      locale: "de-DE",
    },
    us: {
      catalog: {
        cart: {
          profile: {
            help: "{#link}Help{/link} for {$name}",
            total: "Total: {$amount :number}",
          },
          title: "Cart",
        },
        title: "Home",
      },
      locale: "en-US",
    },
  } as const;

  const setup = () => {
    const load = vi.fn((locale: RouteLocale) =>
      Promise.resolve(catalogs[locale])
    );
    const resolveLocale = vi.fn((): Promise<RouteLocale> =>
      Promise.resolve("de")
    );
    return {
      getMessages: createServerMessages(load, resolveLocale).getMessages,
      load,
      resolveLocale,
    };
  };

  it("applies relative keys to plain, source, and rich lookup in the resolved locale", async () => {
    const { getMessages, load, resolveLocale } = setup();

    const t = await getMessages({ namespace: "cart.profile" });

    expect(t("total", { amount: 1234.5 })).toBe("Summe: 1.234,5");
    expect(t.getSource("total")).toBe("Summe: {$amount :number}");
    expect(t.locale).toBe("de-DE");
    expect(
      renderToStaticMarkup(
        formatRichMessage(
          t,
          "help",
          { link: (children) => createElement("a", null, children) },
          { name: "Ada" }
        )
      )
    ).toBe("<a>Hilfe</a> für Ada");
    expect(resolveLocale).toHaveBeenCalledExactlyOnceWith();
    expect(load).toHaveBeenCalledExactlyOnceWith("de");
  });

  it("loads only an explicit locale without resolving the route", async () => {
    const { getMessages, load, resolveLocale } = setup();

    const t = await getMessages({ locale: "us", namespace: "cart.profile" });

    expect(t("total", { amount: 1234.5 })).toBe("Total: 1,234.5");
    expect(t.locale).toBe("en-US");
    expect(resolveLocale).not.toHaveBeenCalled();
    expect(load).toHaveBeenCalledExactlyOnceWith("us");
  });

  it("does not fall back to keys outside the namespace", async () => {
    const { getMessages } = setup();
    const t = await getMessages({ namespace: "cart" });

    expect(t("title")).toBe("Warenkorb");
    // @ts-expect-error Scoped keys are relative to the selected branch.
    expect(t.getSource("cart.title")).toBeUndefined();
    // @ts-expect-error Scoped keys are relative to the selected branch.
    expect(() => t("cart.title")).toThrow("Unknown message key: cart.title");
  });
});

describe("createMessage", () => {
  it("renders with values and accepts an explicit locale", async () => {
    const loaders = { de: german, us: english };
    const resolveLocale = vi.fn((): Promise<RouteLocale> =>
      Promise.resolve("de")
    );
    const Message = createMessage(
      createGetMessages(
        (locale) => Promise.resolve(loaders[locale]),
        resolveLocale
      )
    );

    await expect(
      Message({ locale: "us", message: "greeting", values: { name: "Ada" } })
    ).resolves.toBe("Hello, Ada!");
    expect(resolveLocale).not.toHaveBeenCalled();
    await expect(
      Message({ message: "greeting", values: { name: "Ada" } })
    ).resolves.toBe("Hallo, Ada!");
    expect(resolveLocale).toHaveBeenCalledOnce();
  });
});

describe("createServerMessages", () => {
  it("binds the accessor and component to the same locale resolver and loader", async () => {
    const loaders = { de: german, us: english };
    const resolveLocale = vi.fn((): Promise<RouteLocale> =>
      Promise.resolve("de")
    );
    const load = vi.fn((locale: RouteLocale) =>
      Promise.resolve(loaders[locale])
    );
    const { getMessages, Message } = createServerMessages(load, resolveLocale);

    const t = await getMessages();
    expect(t("greeting", { name: "Ada" })).toBe("Hallo, Ada!");
    await expect(
      Message({ message: "greeting", values: { name: "Ada" } })
    ).resolves.toBe("Hallo, Ada!");
    await expect(
      Message({ locale: "us", message: "greeting", values: { name: "Ada" } })
    ).resolves.toBe("Hello, Ada!");
    expect(resolveLocale).toHaveBeenCalledTimes(2);
    expect(load.mock.calls).toEqual([["de"], ["de"], ["us"]]);
  });
});

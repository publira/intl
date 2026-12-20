// @vitest-environment jsdom
/// <reference lib="es2024.promise" />

import { Suspense, act, useState } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { createClientMessages } from "../src/client.js";
import { formatRichMessage } from "../src/react.js";
import type { RichMessageRenderer } from "../src/react.js";

const messages = {
  cart: {
    greeting: "Hallo, {$name}!",
    profile: {
      rich: "{#emphasis}{$amount}{/emphasis}",
      title: "Nested profile title",
      total: "Summe: {$amount}",
    },
  },
  "cart.profile": { title: "Profil" },
  "cart.profile.total": "Outside the profile branch",
  // oxlint-disable-next-line unicorn/no-thenable -- An MF2 string named then is a valid catalog key.
  then: "Später",
};
const { ClientMessagesProvider, useClientLocale, useClientMessages } =
  createClientMessages<typeof messages, "de-DE" | "en-US">();

const Locale = () => <p>{useClientLocale()}</p>;
const renderEmphasis: RichMessageRenderer = (children) => <em>{children}</em>;

const RichGreeting = () => {
  const t = useClientMessages("cart.profile");
  const [amount, setAmount] = useState(12_345.5);

  return (
    <button
      data-source={t.getSource("total")}
      onClick={() => setAmount(2345.5)}
      type="button"
    >
      {t("title")} {t("total", { amount })}{" "}
      {formatRichMessage(t, "rich", { emphasis: renderEmphasis }, { amount })}
    </button>
  );
};

const Greeting = () => {
  const t = useClientMessages();
  const [name, setName] = useState("Ada");
  return (
    <button
      data-source={t.getSource("cart.greeting")}
      lang={t.locale}
      onClick={() => setName("Grace")}
      type="button"
    >
      {t("cart.greeting", { name })} {t("then")}
    </button>
  );
};

it("renders the locale with a locale-only provider", () => {
  expect(
    renderToString(
      <ClientMessagesProvider locale="de-DE" messages={null}>
        <Locale />
      </ClientMessagesProvider>
    )
  ).toBe("<p>de-DE</p>");
});

it("diagnoses a translation without messages and a locale read outside the provider", () => {
  expect(() =>
    renderToString(
      <ClientMessagesProvider locale="de-DE">
        <Greeting />
      </ClientMessagesProvider>
    )
  ).toThrow("Client messages require a catalog in ClientMessagesProvider.");
  expect(() => renderToString(<Locale />)).toThrow(
    "Client locale requires a ClientMessagesProvider."
  );
});

it("formats selected messages during hydration and with later client state", async () => {
  const app = (
    <ClientMessagesProvider locale="de-DE" messages={messages}>
      <Greeting />
    </ClientMessagesProvider>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(app);
  const button = container.querySelector("button");
  const onRecoverableError = vi.fn();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = hydrateRoot(container, app, { onRecoverableError });

  try {
    await act(() => Promise.resolve());
    expect(container.querySelector("button")).toBe(button);
    expect(button?.textContent).toBe("Hallo, Ada! Später");
    expect(button?.lang).toBe("de-DE");
    expect(button?.dataset.source).toBe(messages.cart.greeting);

    await act(() => button?.click());
    expect(button?.textContent).toBe("Hallo, Grace! Später");
    expect(onRecoverableError).not.toHaveBeenCalled();
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it("shows the locale while a selected catalog suspends and renders the translation once fulfilled", async () => {
  const catalog = Promise.withResolvers<typeof messages>();
  const app = (
    <ClientMessagesProvider locale="de-DE" messages={catalog.promise}>
      <Locale />
      <Suspense fallback={<p>Loading messages</p>}>
        <Greeting />
      </Suspense>
    </ClientMessagesProvider>
  );
  const container = document.createElement("div");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(container);

  try {
    await act(() => root.render(app));
    expect(container.textContent).toBe("de-DELoading messages");

    await act(async () => {
      catalog.resolve(messages);
      await catalog.promise;
    });
    expect(container.textContent).toBe("de-DEHallo, Ada! Später");
    expect(renderToString(app)).not.toContain("Loading messages");
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it("resolves scoped messages during hydration and formats them with the current provider locale", async () => {
  const app = (
    <ClientMessagesProvider locale="de-DE" messages={messages}>
      <RichGreeting />
    </ClientMessagesProvider>
  );
  const container = document.createElement("div");
  container.innerHTML = renderToString(app);
  const button = container.querySelector("button");
  const emphasis = container.querySelector("em");
  const onRecoverableError = vi.fn();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = hydrateRoot(container, app, { onRecoverableError });

  try {
    await act(() => Promise.resolve());
    expect(button?.dataset.source).toBe(messages.cart.profile.total);
    expect(button?.textContent).toBe("Profil Summe: 12.345,5 12.345,5");
    await act(() => button?.click());
    expect(container.querySelector("em")).toBe(emphasis);
    expect(button?.textContent).toBe("Profil Summe: 2.345,5 2.345,5");
    await act(() =>
      root.render(
        <ClientMessagesProvider locale="en-US" messages={messages}>
          <RichGreeting />
        </ClientMessagesProvider>
      )
    );
    expect(button?.textContent).toBe("Profil Summe: 2,345.5 2,345.5");
    expect(onRecoverableError).not.toHaveBeenCalled();
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

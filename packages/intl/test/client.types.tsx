import type { ReactElement, ReactNode } from "react";
import { expectTypeOf } from "vitest";

import { createClientMessages } from "../src/client.js";
import { formatRichMessage } from "../src/react.js";
import { getClientMessagesProps } from "../src/server.js";

const fullCatalog = {
  cart: { greeting: "Hi, {$name}!", serverSummary: "Print summary" },
  receipt: { title: "Receipt" },
};

const selectMessages = () => ({
  cart: { greeting: fullCatalog.cart.greeting },
});
const { ClientMessagesProvider, useClientLocale, useClientMessages } =
  createClientMessages<ReturnType<typeof selectMessages>, "en-US" | "de-DE">();

const props = getClientMessagesProps("en-US", selectMessages);
expectTypeOf(props.locale).toEqualTypeOf<"en-US">();
expectTypeOf(
  <ClientMessagesProvider {...props}>Cart</ClientMessagesProvider>
).toMatchTypeOf<ReactElement>();

export const useCartGreeting = () => {
  const t = useClientMessages();
  expectTypeOf(useClientLocale()).toEqualTypeOf<"en-US" | "de-DE">();
  expectTypeOf(t.locale).toEqualTypeOf<"en-US" | "de-DE">();
  expectTypeOf(t.getSource("cart.greeting")).toEqualTypeOf<
    string | undefined
  >();
  expectTypeOf(
    formatRichMessage(t, "cart.greeting", {
      emphasis: (children) => <em>{children}</em>,
    })
  ).toEqualTypeOf<ReactNode>();

  // @ts-expect-error The client catalog excludes server-only keys in the same namespace.
  t("cart.serverSummary");
  // @ts-expect-error Raw source access uses the same projected key set.
  t.getSource("receipt.title");
  // @ts-expect-error Rich messages use the same projected key set.
  formatRichMessage(t, "cart.serverSummary", {});

  return t("cart.greeting", { name: "Ada" });
};

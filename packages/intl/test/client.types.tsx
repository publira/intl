import type { ReactElement } from "react";
import { expectTypeOf } from "vitest";

import { createClientMessages } from "../src/client.js";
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

  // @ts-expect-error The client catalog excludes server-only keys in the same namespace.
  t("cart.serverSummary");
  // @ts-expect-error Raw source access uses the same projected key set.
  t.getSource("receipt.title");

  return t("cart.greeting", { name: "Ada" });
};

import type { ReactElement, ReactNode } from "react";
import { expectTypeOf } from "vitest";

import { createClientMessages } from "../src/client.js";
import { formatRichMessage } from "../src/react.js";
import { getClientMessagesProps } from "../src/server.js";

const fullCatalog = {
  cart: {
    greeting: "Hi, {$name}!",
    profile: {
      checks: { basic: "Basic", full: "Full", label: "Checks" },
      label: "Profile",
    },
    serverSummary: "Print summary",
  },
  receipt: { title: "Receipt" },
};

const selectMessages = () => ({
  cart: {
    greeting: fullCatalog.cart.greeting,
    profile: fullCatalog.cart.profile,
  },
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

export const useCartProfile = (profile: "basic" | "full") => {
  const t = useClientMessages("cart.profile");
  expectTypeOf(t.locale).toEqualTypeOf<"en-US" | "de-DE">();
  expectTypeOf(t(`checks.${profile}`)).toEqualTypeOf<string>();
  expectTypeOf(t.getSource("label")).toEqualTypeOf<string | undefined>();
  expectTypeOf(formatRichMessage(t, "label", {})).toEqualTypeOf<ReactNode>();

  // @ts-expect-error The namespace must be a branch of the client projection.
  useClientMessages("receipt");
  // @ts-expect-error A leaf of the client projection cannot be a namespace.
  useClientMessages("cart.greeting");
  // @ts-expect-error Scoped keys are relative to the selected branch.
  t("cart.profile.label");
  // @ts-expect-error Sources use the same relative leaf keys.
  t.getSource("checks");
  // @ts-expect-error Rich messages use the same scope as plain messages.
  formatRichMessage(t, "greeting", {});
  // @ts-expect-error Selecting a branch does not expose server-only messages.
  useClientMessages("cart")("serverSummary");

  return t("label");
};

export const useProfileCheck = (
  namespace: "cart.profile" | "cart.profile.checks"
) => {
  const t = useClientMessages(namespace);
  // @ts-expect-error This key is only available in one of the possible namespaces.
  t("checks.basic");
  return formatRichMessage(t, "label", {});
};

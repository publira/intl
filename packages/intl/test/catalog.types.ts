import { expectTypeOf } from "vitest";

import { bindMessages } from "../src/index.js";
import type {
  ExactCatalog,
  MessageKey,
  MessageTree,
  MessageValues,
} from "../src/index.js";

const english = {
  greeting: "Hello, {$name}",
  nav: { home: "Home" },
  "nav.cart": "Cart",
} as const satisfies MessageTree;

const german = {
  greeting: "Hallo, {$name}",
  nav: { home: "Startseite" },
  "nav.cart": "Warenkorb",
} as const satisfies MessageTree;

const missing = { greeting: "Hallo, {$name}", nav: { home: "Startseite" } };
const extra = { ...german, nav: { ...german.nav, settings: "Einstellungen" } };

type OptionalExtra = typeof german & { extras?: string };
type OptionalNestedExtra = typeof german & {
  nav: { settings?: string };
};
type OptionalNestedLeaf = Omit<typeof german, "nav"> & {
  nav: { home?: string };
};

expectTypeOf<ExactCatalog<typeof german, typeof english>>().toEqualTypeOf<
  typeof german
>();
expectTypeOf<ExactCatalog<typeof missing, typeof english>>().toBeNever();
expectTypeOf<ExactCatalog<typeof extra, typeof english>>().toBeNever();
expectTypeOf<ExactCatalog<OptionalExtra, typeof english>>().toBeNever();
expectTypeOf<ExactCatalog<OptionalNestedExtra, typeof english>>().toBeNever();
expectTypeOf<ExactCatalog<OptionalNestedLeaf, typeof english>>().toBeNever();
expectTypeOf<MessageKey<typeof english>>().toEqualTypeOf<
  "greeting" | "nav.home" | "nav.cart"
>();

const t = bindMessages(english, "en-GB");
const de = bindMessages(german, "de-DE");

expectTypeOf(t.locale).toEqualTypeOf<"en-GB">();
expectTypeOf(de.locale).toEqualTypeOf<"de-DE">();
expectTypeOf(t("nav.home")).toEqualTypeOf<string>();
expectTypeOf(de.getSource("nav.cart")).toEqualTypeOf<string | undefined>();

const values: MessageValues = { amount: 1n, fraction: 1.5, name: "Ada" };
t("greeting", values);

// @ts-expect-error Only known leaf keys can be formatted.
t("nav.missing");
// @ts-expect-error Namespaces are not messages.
t("nav");
// @ts-expect-error Source access uses the same leaf keys.
t.getSource("nav");

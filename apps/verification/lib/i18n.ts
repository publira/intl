import "server-only";
import { createServerMessages } from "@publira/intl/server";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";

import type en from "./messages/en.json";

export type Catalog = typeof en;

const catalogLoaders = import.meta.glob<Catalog>("./messages/*.json", {
  import: "default",
});

const formattingLocales = { de: "de-DE", en: "en-GB" } as const;

type Locale = keyof typeof formattingLocales;

const isLocale = (locale: string): locale is Locale =>
  Object.hasOwn(formattingLocales, locale);

export const locales = Object.keys(formattingLocales).filter(isLocale);

export const resolveLocale = async () => {
  const locale = await getRootLocale();
  if (!isLocale(locale)) {
    notFound();
  }

  return locale;
};

export const loadCatalog = async (locale: Locale) => {
  const load = catalogLoaders[`./messages/${locale}.json`];
  if (!load) {
    throw new Error(`Missing message catalog for locale "${locale}"`);
  }

  return { catalog: await load(), locale: formattingLocales[locale] };
};

export const { getMessages, Message } = createServerMessages(
  loadCatalog,
  resolveLocale
);

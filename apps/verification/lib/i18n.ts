import "server-only";
import { createServerMessages } from "@publira/intl/server";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";

import type en from "./messages/en.json";

export type Catalog = typeof en;

const loaders = {
  de: { locale: "de-DE", load: () => import("./messages/de.json") },
  en: { locale: "en-GB", load: () => import("./messages/en.json") },
} as const satisfies Record<
  string,
  { locale: string; load: () => Promise<{ default: Catalog }> }
>;

type Locale = keyof typeof loaders;

const isLocale = (locale: string): locale is Locale =>
  Object.hasOwn(loaders, locale);

export const locales = Object.keys(loaders).filter(isLocale);

export const resolveLocale = async () => {
  const locale = await getRootLocale();
  if (!isLocale(locale)) {
    notFound();
  }

  return locale;
};

export const loadCatalog = async (locale: Locale) => {
  const { locale: formattingLocale, load } = loaders[locale];
  const { default: catalog } = await load();

  return { catalog, locale: formattingLocale };
};

export const { getMessages, Message } = createServerMessages(
  loadCatalog,
  resolveLocale
);

import "server-only";
import { createGetMessages } from "@publira/intl/server";
import { notFound } from "next/navigation";

const loaders = {
  de: () => import("./messages/de"),
  en: () => import("./messages/en"),
};

type Locale = keyof typeof loaders;
export type LocaleParams = Promise<{ locale: string }>;

const isLocale = (locale: string): locale is Locale =>
  Object.hasOwn(loaders, locale);

export const locales = Object.keys(loaders).filter(isLocale);

export const resolveLocale = async (params: LocaleParams) => {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return locale;
};

export const loadCatalog = (locale: Locale) => loaders[locale]();

export const getPageMessages = (params: LocaleParams) =>
  createGetMessages(loadCatalog, () => resolveLocale(params))();

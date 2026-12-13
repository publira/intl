import Link from "next/link";

import { getMessages, locales, resolveLocale } from "../i18n";
import { LocaleDisplay, LocaleProvider } from "./locale-display";

const LocaleOnlyPage = async () => {
  const [routeLocale, { locale }] = await Promise.all([
    resolveLocale(),
    getMessages(),
  ]);

  return (
    <main>
      <h1>Locale only</h1>
      <LocaleProvider locale={locale}>
        <LocaleDisplay />
      </LocaleProvider>
      <Link href={`/${routeLocale}`} prefetch={false}>
        Open translations
      </Link>
      {locales
        .filter((slug) => slug !== routeLocale)
        .map((slug) => (
          <Link href={`/${slug}/locale-only`} key={slug} prefetch={false}>
            Switch to {slug}
          </Link>
        ))}
    </main>
  );
};

export default LocaleOnlyPage;

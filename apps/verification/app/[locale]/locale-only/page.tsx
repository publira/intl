import Link from "next/link";

import { getPageMessages, locales, resolveLocale } from "../i18n";
import type { LocaleParams } from "../i18n";
import { LocaleDisplay, LocaleProvider } from "./locale-display";

const LocaleOnlyPage = async ({ params }: { params: LocaleParams }) => {
  const [routeLocale, { locale }] = await Promise.all([
    resolveLocale(params),
    getPageMessages(params),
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

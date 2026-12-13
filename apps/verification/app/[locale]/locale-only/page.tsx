import Link from "next/link";

import {
  LocaleDisplay,
  LocaleProvider,
} from "../../../components/locale-display";
import { getMessages, locales, resolveLocale } from "../../../lib/i18n";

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

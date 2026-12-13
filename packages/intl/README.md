# @publira/intl

Format nested message catalogs with Unicode MessageFormat 2. Bind an app-owned catalog to its BCP 47 formatting locale. The package requires Node.js 24 or later.

```ts
import { bindMessages, validateCatalogs } from "@publira/intl";
import type { ExactCatalog } from "@publira/intl";

const english = { cart: { greeting: "Hello, {$name}!" } };
const german = { cart: { greeting: "Hallo, {$name}!" } };
const checkedGerman: ExactCatalog<typeof german, typeof english> = german;

const t = bindMessages(checkedGerman, "de-DE");
t("cart.greeting", { name: "Ada" }); // "Hallo, Ada!"
t.getSource("cart.greeting"); // "Hallo, {$name}!"
t.locale; // "de-DE"

const errors = validateCatalogs({ "en-GB": english, "de-DE": checkedGerman });
if (errors.length) {
  throw new Error(
    errors
      .map(
        ({ locale, key, message }) => `${locale} ${key || "(root)"}: ${message}`
      )
      .join("\n")
  );
}
```

`bindMessages` accepts known dotted string-leaf keys. `getMessage` accepts a dynamic string key with the catalog and locale on each call. `formatMessage` formats an already resolved source string. Lookup follows own properties. At each level a string at an exact key such as `"cart.greeting"` takes precedence over walking farther into the tree. If several namespaces match a prefix, lookup tries the shorter prefix first. `getSource` returns `undefined` for an absent message.

Missing keys and invalid MF2 templates throw outside `NODE_ENV=production`. In production, missing keys return the key itself and invalid templates return the original source. An unresolved variable renders as `{$name}` in every environment. Escape literal braces with `\{` and `\}` in MF2 and double the backslashes when writing those escapes in JSON. The formatter uses the supplied locale for number formatting and plural selection and leaves bidi isolation disabled, matching the upstream formatter.

Run `validateCatalogs` at build time on the app's catalogs. It checks every string leaf for MF2 syntax and data model errors. It compares each catalog with the first locale for leaf paths and external variable names. Each diagnostic includes the locale, dotted key, original path segments, and an explanation. A valid set returns an empty array.

Catalog messages can use declarations, selection, and markup. The catalog policy allows `:integer`, `:number`, `:offset`, and `:string`. Write `{$name}` for a variable. The legacy bare placeholder `{name}` is rejected because MF2 interprets it as literal text. A translation can use `.input {$name}` to declare a variable it receives without rendering it.

pnpm includes the workspace's `LICENSE` in the package.

## Next.js App Router

Import `createGetMessages` and `createMessage` from `@publira/intl/server` in server modules. The app supplies an async locale resolver and a loader that returns `{ catalog, locale }`. Use a map of static import paths to load only the selected locale. Each module exports a BCP 47 formatting tag as `locale`, which can differ from the route identifier. Give the catalogs the same keys and check them with `validateCatalogs`.

In this example, `messages/us.ts` exports `locale = "en-US"` and `catalog = { home: { title: "Welcome", greeting: "Hello, {$name}!" } }`. The German module exports the same keys with German translations and `locale = "de-DE"`.

```ts
// app/[locale]/i18n.ts
import "server-only";
import { createGetMessages } from "@publira/intl/server";
import { notFound } from "next/navigation";

const loaders = {
  de: () => import("./messages/de"),
  us: () => import("./messages/us"),
};

type Locale = keyof typeof loaders;
export type LocaleParams = Promise<{ locale: string }>;

const isLocale = (locale: string): locale is Locale =>
  Object.hasOwn(loaders, locale);

export const locales = Object.keys(loaders).filter(isLocale);

export const getPageMessages = (params: LocaleParams) =>
  createGetMessages(
    (locale) => loaders[locale](),
    async () => {
      const { locale } = await params;
      if (!isLocale(locale)) {
        notFound();
      }

      return locale;
    }
  );
```

```tsx
// app/[locale]/page.tsx
import { createMessage } from "@publira/intl/server";
import type { Metadata } from "next";

import { getPageMessages, locales } from "./i18n";
import type { LocaleParams } from "./i18n";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: LocaleParams;
}): Promise<Metadata> {
  const t = await getPageMessages(params)();
  return { title: t("home.title") };
}

export default async function Home({ params }: { params: LocaleParams }) {
  const getMessages = getPageMessages(params);
  const Message = createMessage(getMessages);

  return (
    <h1>
      <Message message="home.greeting" values={{ name: "Ada" }} />
    </h1>
  );
}
```

For a string in a Server Component, use `const t = await getMessages()` and render `t("home.greeting", { name: "Ada" })`. Reuse that accessor for more strings or read raw MF2 with `t.getSource(key)` and its formatting tag with `t.locale`. Each call to `getMessages` invokes the selected loader. When the app has already resolved a locale, `getMessages("de")` and `<Message locale="de" message="home.title" />` bypass the resolver.

The example reads `params` supplied by the App Router and generates both locale paths at build time. Prerendering depends on the app's locale resolver and the other data used by the route. [Next.js generateStaticParams](https://nextjs.org/docs/app/api-reference/functions/generate-static-params)

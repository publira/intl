# @publira/intl

Format nested message catalogs with Unicode MessageFormat 2. Bind an app-owned catalog to its BCP 47 formatting locale. The ESM package supports Node.js 24 or later, Next.js 16 App Router, and React 19. The React and Next.js peers are optional for consumers of the core and validation APIs. React consumers supply React 19, and App Router consumers supply Next.js 16 and its React and React DOM dependencies. TypeScript consumers of the React APIs also install `@types/react` 19.

| Entry | API |
| --- | --- |
| `@publira/intl` | Framework-neutral catalog types, lookup, and formatting |
| `@publira/intl/validation` | Build-time catalog validation and MF2 variable inspection |
| `@publira/intl/server` | App Router server accessors and client provider props |
| `@publira/intl/client` | Client provider factory and hooks |
| `@publira/intl/react` | Rich-message rendering for Server and Client Components |

```ts
import { bindMessages } from "@publira/intl";
import type { ExactCatalog } from "@publira/intl";

const english = { cart: { greeting: "Hello, {$name}!" } };
const german = { cart: { greeting: "Hallo, {$name}!" } };
const checkedGerman: ExactCatalog<typeof german, typeof english> = german;

const t = bindMessages(checkedGerman, "de-DE");
t("cart.greeting", { name: "Ada" }); // "Hallo, Ada!"
t.getSource("cart.greeting"); // "Hallo, {$name}!"
t.locale; // "de-DE"
```

`bindMessages` accepts known dotted string-leaf keys. `getMessage` accepts a dynamic string key with the catalog and locale on each call. `formatMessage` formats an already resolved source string. Lookup follows own properties. At each level a string at an exact key such as `"cart.greeting"` takes precedence over walking farther into the tree. If several namespaces match a prefix, lookup tries the shorter prefix first. `getSource` returns `undefined` for an absent message.

Missing keys and invalid MF2 templates throw outside `NODE_ENV=production`. In production, missing keys return the key itself and invalid templates return the original source. An unresolved variable renders as `{$name}` in every environment. Escape literal braces with `\{` and `\}` in MF2 and double the backslashes when writing those escapes in JSON. The formatter uses the supplied locale for number formatting and plural selection and leaves bidi isolation disabled, matching the upstream formatter.

## Catalog validation

Run `validateCatalogs` from `@publira/intl/validation` at build time on the app's catalogs.

```ts
import { validateCatalogs } from "@publira/intl/validation";

import { catalog as german } from "./lib/messages/de";
import { catalog as english } from "./lib/messages/us";

const errors = validateCatalogs({ "en-GB": english, "de-DE": german });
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

Validation checks every string leaf for MF2 syntax and data model errors. It compares each catalog with the first locale for leaf paths and external variable names. Each diagnostic includes the locale, dotted key, original path segments, and an explanation. A valid set returns an empty array.

Catalog messages can use declarations, selection, and markup. The catalog policy allows `:integer`, `:number`, `:offset`, and `:string`. Write `{$name}` for a variable. The legacy bare placeholder `{name}` is rejected because MF2 interprets it as literal text. A translation can use `.input {$name}` to declare a variable it receives without rendering it.

## Build and pack

From the repository root, run the standard pnpm pack command. The package's `prepack` script builds the ESM modules and declarations.

```sh
pnpm install --frozen-lockfile
pnpm --dir packages/intl pack --out ../../dist/publira-intl.tgz
```

Install the resulting archive in a consumer with `npm install /path/to/dist/publira-intl.tgz`.

## Rich messages in React

Import `formatRichMessage` from `@publira/intl/react` in a Server or Client Component with React 19. Pass an accessor you already have from `bindMessages`, `await getMessages()`, or `useClientMessages()`. The helper reads the selected source and formatting locale from that accessor. The message key is typed against its catalog, including any client subset.

Given the MF2 message `Read {#link}the {#emphasis}guide{/emphasis}{/link}, {$name}.`, render it with app-owned elements and props.

```tsx
import { formatRichMessage } from "@publira/intl/react";

<p>
  {formatRichMessage(
    t,
    "help.guide",
    {
      link: (children) => <a href="/help">{children}</a>,
      emphasis: (children) => <em>{children}</em>,
    },
    { name: "Ada" }
  )}
</p>;
```

The translation controls the order and nesting of MF2 markup. A renderer receives only the translated child nodes of a matched pair. The callback supplies all element props, including the link destination. The helper ignores markup options and IDs. React escapes catalog text and interpolated values when rendering them as children. Calling `t("help.guide", { name: "Ada" })` still yields the plain string `Read the guide, Ada.`

Unknown tags preserve their contents, and standalone markers such as `{#break/}` are ignored. A closing marker pairs only with the most recent still-open tag when the names match. Stray or mismatched closing markers are ignored. Open tags left at the end have no wrapper, and any matched tags inside them keep their rendered elements. Missing keys and invalid MF2 templates use the same development errors and production text fallbacks as the plain accessor.

## Next.js App Router

Import `createServerMessages` from `@publira/intl/server` in a server module. Pass a loader that returns `{ catalog, locale }` and an async locale resolver once to get a typed `Message` Server Component and a `getMessages` accessor. The loader returns a BCP 47 formatting tag as `locale`, which can differ from the route identifier. Give the catalogs the same keys and check them with `validateCatalogs` during your app's build.

With Next.js 16.3 or later, place the root layout at `app/[locale]/layout.tsx` to use the generated `locale()` getter from `next/root-params`. Next.js generates the getter types during `next dev`, `next build`, or `next typegen`. The resolver can read the route locale directly in shared server code, so callers can use `getMessages()` without passing `params` through components. [Next.js `next/root-params`](https://nextjs.org/docs/app/api-reference/functions/next-root-params)

The catalog loader below requires [Next.js 16.3 or later with Turbopack](https://nextjs.org/blog/next-16-3#built-in-glob-imports). The glob discovers JSON files at build time and loads only the selected catalog on demand. For webpack or earlier Next.js releases, use a loader map with explicit dynamic imports such as `"./messages/us.json": () => import("./messages/us.json").then((module) => module.default)` in place of the glob.

In this example, `lib/messages/us.json` contains `{ "home": { "title": "Welcome", "greeting": "Hello, {$name}!" } }`. The German catalog at `lib/messages/de.json` contains the same keys with German translations. The formatting locale map defines the supported URL segments and their BCP 47 tags.

```ts
// lib/i18n.ts
import "server-only";
import { createServerMessages } from "@publira/intl/server";
import { notFound } from "next/navigation";
import { locale as getRootLocale } from "next/root-params";

import type us from "./messages/us.json";

type Catalog = typeof us;

const catalogLoaders = import.meta.glob<Catalog>("./messages/*.json", {
  import: "default",
});

const formattingLocales = { de: "de-DE", us: "en-US" } as const;

type Locale = keyof typeof formattingLocales;

const isLocale = (locale: string): locale is Locale =>
  Object.hasOwn(formattingLocales, locale);

export const locales = Object.keys(formattingLocales).filter(isLocale);

const loadCatalog = async (locale: Locale) => {
  const load = catalogLoaders[`./messages/${locale}.json`];
  if (!load) {
    throw new Error(`Missing message catalog for locale "${locale}"`);
  }

  return { catalog: await load(), locale: formattingLocales[locale] };
};

export const { getMessages, Message } = createServerMessages(
  loadCatalog,
  async () => {
    const locale = await getRootLocale();
    if (!isLocale(locale)) {
      notFound();
    }

    return locale;
  }
);
```

```tsx
// app/[locale]/layout.tsx
import { getMessages, locales } from "../../lib/i18n";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const { locale } = await getMessages();
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
}
```

```tsx
// app/[locale]/page.tsx
import type { Metadata } from "next";

import { getMessages, Message } from "../../lib/i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getMessages();
  return { title: t("home.title") };
}

export default function Home() {
  return (
    <h1>
      <Message message="home.greeting" values={{ name: "Ada" }} />
    </h1>
  );
}
```

For a string in a Server Component, use `const t = await getMessages()` and render `t("home.greeting", { name: "Ada" })`. Reuse that accessor for more strings or read raw MF2 with `t.getSource(key)` and its formatting tag with `t.locale`. Each call to `getMessages` invokes the selected loader. When the app has already resolved a locale, `getMessages("de")` and `<Message locale="de" message="home.title" />` bypass the resolver.

Pass a namespace such as `getMessages({ namespace: "home" })` to use keys relative to that branch of the catalog. Add `locale` to select both, as in `getMessages({ locale: "de", namespace: "home" })`. Without `locale`, the call uses the resolver. Only the selected locale's catalog is loaded in either case.

```tsx
const t = await getMessages({ namespace: "home" });
t("title");
t("greeting", { name: "Ada" });
```

The same relative keys apply to `t.getSource("greeting")` and `formatRichMessage(t, "greeting", renderers)`, and formatting stays in the loaded catalog's locale. Nested branches use dotted paths, and TypeScript rejects unknown namespaces and keys outside the selected branch. `Message` takes full catalog keys.

The example generates both locale paths at build time and returns 404 for unlisted locales. Prerendering depends on the app's locale resolver and the other data used by the route. [Next.js `generateStaticParams`](https://nextjs.org/docs/app/api-reference/functions/generate-static-params)

On earlier Next.js 16 releases or when the locale segment is below the root layout, supply a resolver that reads and validates `locale` from the `params` prop supplied to your page or layout. The server entry also exports `createGetMessages` to build an accessor and `createMessage` to turn an existing accessor into a Server Component.

### Client Components

With React 19, call `createClientMessages` once at module scope in an app-owned `"use client"` module. Give it the type of the catalog subset that Client Components may use. A locale-only app can call `createClientMessages()` and use just `ClientMessagesProvider` and `useClientLocale`.

```tsx
// components/client-messages.tsx
"use client";

import { createClientMessages } from "@publira/intl/client";

import type { ClientCatalog } from "../lib/client-catalog";

export const { ClientMessagesProvider, useClientLocale, useClientMessages } =
  createClientMessages<ClientCatalog>();
```

Define the projection in a server module. Select each key or namespace you want to send to the browser. A TypeScript type annotation by itself leaves the runtime object intact.

```ts
// lib/client-catalog.ts
import "server-only";
import type { catalog } from "./messages/us";

export function selectClientMessages({ home }: typeof catalog) {
  return { home: { greeting: home.greeting } };
}

export type ClientCatalog = ReturnType<typeof selectClientMessages>;
```

For locale-only pages, pass the resolved formatting tag as the provider's only data prop.

```tsx
<ClientMessagesProvider locale={locale}>{children}</ClientMessagesProvider>
```

Given a resolved formatting tag and selected catalog, pass them as provider props. You can also pass a server-owned loader to `getClientMessagesProps`. It receives the selected locale, and its result becomes the `messages` prop.

```tsx
// In a Server Component in app/[locale] with the active catalog already loaded
import { getClientMessagesProps } from "@publira/intl/server";

import { ClientMessagesProvider } from "../../components/client-messages";
import { selectClientMessages } from "../../lib/client-catalog";

// Render this with the resolved formatting locale and the active catalog.
<ClientMessagesProvider
  {...getClientMessagesProps(locale, selectClientMessages(catalog))}
>
  {children}
</ClientMessagesProvider>;
```

An async loader such as `async (locale) => selectClientMessages(await loadCatalog(locale))` starts on the server. The provider can render immediately, and `useClientLocale()` can read the locale while the loader runs. Wrap translation consumers in `<Suspense>` to show a fallback while the message promise is pending. A rejected loader promise propagates to React's error handling.

`useClientMessages()` returns the bound accessor. Call `t("home.greeting", { name })` during render with current client state, and use `t.getSource("home.greeting")` or `t.locale` to read the MF2 source and formatting tag. The accessor keys come from `ClientCatalog`. Both hooks require the matching provider and throw `Client locale requires a ClientMessagesProvider.` outside it. A translation consumer inside a locale-only provider throws `Client messages require a catalog in ClientMessagesProvider.`

Pass a namespace such as `useClientMessages("home")` to use keys relative to that branch of `ClientCatalog`. The same relative keys apply to `t("greeting", { name })`, `t.getSource("greeting")`, and `formatRichMessage(t, "greeting", renderers)`. Nested branches use dotted paths. If several branches match a namespace, lookup first checks an exact branch key and then tries shorter namespace prefixes until it finds the message.

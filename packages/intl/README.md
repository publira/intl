# @publira/intl

Format nested message catalogs with Unicode MessageFormat 2. Bind an app-owned catalog to its BCP 47 formatting locale.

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

pnpm includes the workspace's `LICENSE` in the package. The [upstream attribution](NOTICE) also accompanies the package.

import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import type { Page, Response } from "@playwright/test";

const translations = {
  de: {
    clientSource: "DE_CLIENT_SOURCE_SENTINEL",
    cart: [
      "Dein Warenkorb ist leer",
      "1 Artikel im Warenkorb",
      "2 Artikel in deinem Warenkorb",
    ],
    locale: "de-DE",
    heading: "Willkommen, Ada!",
    link: "die Anleitung",
    title: "Deutsches Beispiel",
  },
  en: {
    clientSource: "EN_CLIENT_SOURCE_SENTINEL",
    cart: [
      "Your basket is empty",
      "1 item in your basket",
      "2 items in your basket",
    ],
    locale: "en-GB",
    heading: "Welcome, Ada!",
    link: "the guide",
    title: "English fixture",
  },
};

const serverOnly = [
  "fixtureUnusedServer",
  "DE_SERVER_SOURCE_SENTINEL",
  "EN_SERVER_SOURCE_SENTINEL",
  "fixtureHeading",
  "fixtureTitle",
  "fixtureGuide",
  "{$guest}",
  "{#link}",
];

const noCatalog = [
  ...serverOnly,
  "fixtureCart",
  "fixtureCounter",
  ".match $count",
  translations.de.clientSource,
  translations.en.clientSource,
];

const expectPrerendered = (route: string) => {
  const manifest = new URL("../.next/prerender-manifest.json", import.meta.url);
  const { routes } = JSON.parse(readFileSync(manifest, "utf-8")) as {
    routes: Record<string, unknown>;
  };
  expect(Object.hasOwn(routes, route), `${route} was prerendered`).toBe(true);
};

const expectNoCatalogData = (
  body: string,
  forbidden: readonly string[],
  source: string
) => {
  for (const marker of forbidden) {
    expect(body.includes(marker), `${source} exposes ${marker}`).toBe(false);
  }
};

const trackScripts = (page: Page) => {
  const responses: Response[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") {
      responses.push(response);
    }
  });

  return async (forbidden: readonly string[]) => {
    expect(responses.length, "browser-loaded scripts").toBeGreaterThan(0);
    await Promise.all(
      responses.map(async (response) => {
        expect(response.ok(), response.url()).toBe(true);
        expectNoCatalogData(await response.text(), forbidden, response.url());
      })
    );
  };
};

const navigate = async (page: Page, linkName: string, route: string) => {
  const responses: Response[] = [];
  const captureFlight = (response: Response) => {
    if (response.request().headers().rsc === "1") {
      responses.push(response);
    }
  };

  page.on("response", captureFlight);
  try {
    const flight = page.waitForResponse((response) =>
      response.headers()["content-type"]?.startsWith("text/x-component")
    );

    await page.getByRole("link", { name: linkName, exact: true }).click();
    await flight;
    await expect(page).toHaveURL(route);
    await page.waitForLoadState("load");

    expect(
      responses.length,
      "navigation responses requested with RSC headers"
    ).toBeGreaterThan(0);
    const bodies = await Promise.all(
      responses.map((response) => {
        expect(response.ok(), response.url()).toBe(true);
        return response.text();
      })
    );
    return bodies.join("\n");
  } finally {
    page.off("response", captureFlight);
  }
};

for (const [slug, expected] of Object.entries(translations)) {
  const other = slug === "de" ? "en" : "de";
  const route = `/${slug}`;
  const localeOnly = `${route}/locale-only`;

  test(`${route} prerenders and hydrates with only the selected messages`, async ({
    context,
    page,
  }) => {
    expectPrerendered(route);
    const forbidden = [...serverOnly, translations[other].clientSource];
    const checkEntryScripts = trackScripts(page);
    const document = await page.goto(route);
    expect(document?.ok()).toBe(true);
    const html = (await document?.text()) ?? "";

    expect(html).toContain(`<html lang="${expected.locale}">`);
    expect(html.replaceAll("<!-- -->", "")).toContain(
      `<h1>${expected.heading}</h1>`
    );
    expect(html).toContain(`<title>${expected.title}</title>`);
    expect(html).toContain(expected.clientSource);
    expect(html).toContain(expected.cart[0]);
    expectNoCatalogData(html, forbidden, `${route} HTML`);

    const navigation = await context.newPage();
    const checkNavigationScripts = trackScripts(navigation);
    await navigation.goto(localeOnly);
    const flight = await navigate(navigation, "Open translations", route);

    expect(flight).toContain(expected.clientSource);
    expectNoCatalogData(flight, forbidden, `${route} navigation Flight`);
    await expect(
      navigation.getByRole("heading", { name: expected.heading })
    ).toBeVisible();
    await expect(navigation).toHaveTitle(expected.title);
    await expect(
      navigation.getByRole("link", { name: expected.link })
    ).toHaveAttribute("href", "https://example.invalid/help");

    const cart = navigation.getByRole("status");
    const addItem = navigation.getByRole("button", { name: "Add item" });
    await expect(cart).toHaveText(expected.cart[0]);
    await addItem.click();
    await expect(cart).toHaveText(expected.cart[1]);
    await addItem.click();
    await expect(cart).toHaveText(expected.cart[2]);

    await checkEntryScripts(forbidden);
    await checkNavigationScripts(forbidden);
  });

  test(`${localeOnly} sends the locale without messages`, async ({
    context,
    page,
  }) => {
    expectPrerendered(localeOnly);
    const checkEntryScripts = trackScripts(page);
    const document = await page.goto(localeOnly);
    expect(document?.ok()).toBe(true);
    const html = (await document?.text()) ?? "";
    expect(html).toContain(`<html lang="${expected.locale}">`);
    expect(html).toContain(`<p data-testid="locale">${expected.locale}</p>`);
    expectNoCatalogData(html, noCatalog, `${localeOnly} HTML`);

    const navigation = await context.newPage();
    const checkNavigationScripts = trackScripts(navigation);
    await navigation.goto(`/${other}/locale-only`);
    const flight = await navigate(navigation, `Switch to ${slug}`, localeOnly);

    expect(flight).toContain(expected.locale);
    expectNoCatalogData(flight, noCatalog, `${localeOnly} navigation Flight`);
    await expect(navigation.getByTestId("locale")).toHaveText(expected.locale);

    await checkEntryScripts(noCatalog);
    await checkNavigationScripts(noCatalog);
  });
}

test("unsupported root locales return 404", async ({ request }) => {
  const response = await request.get("/fr");
  expect(response.status()).toBe(404);
});

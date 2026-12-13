import { describe, expect, it } from "vitest";

import { validateCatalogs } from "../src/index.js";

describe("validateCatalogs", () => {
  it("accepts translated catalogs whose messages read the same variables", () => {
    expect(
      validateCatalogs({
        "en-GB": {
          cart: {
            summary:
              ".local $total = {$count :integer}\n{{{$total} items for {$name}}}",
          },
          greeting: "Hello, {$name}",
        },
        "de-DE": {
          cart: { summary: "{$name}: {$count :integer} Artikel" },
          greeting: ".input {$name}\n{{Guten Tag}}",
        },
      })
    ).toEqual([]);
  });

  it("reports invalid leaves, syntax, placeholders, and functions with their keys", () => {
    const diagnostics = validateCatalogs({
      "en-GB": {
        cart: { count: 1, items: [], subtotal: null },
        time: "{$at :datetime}",
        title: "Hello, {name}!",
        winner: "{$name",
      },
    });

    expect(diagnostics).toMatchObject([
      { code: "invalid-leaf", key: "cart.count", locale: "en-GB" },
      { code: "invalid-leaf", key: "cart.items", locale: "en-GB" },
      { code: "invalid-leaf", key: "cart.subtotal", locale: "en-GB" },
      {
        code: "invalid-message",
        key: "time",
        locale: "en-GB",
        message: expect.stringContaining(":datetime"),
      },
      {
        code: "invalid-message",
        key: "title",
        locale: "en-GB",
        message: expect.stringContaining("literal text"),
      },
      {
        code: "invalid-message",
        key: "winner",
        locale: "en-GB",
        message: expect.stringContaining("Missing"),
      },
    ]);
  });

  it("reports missing and extra paths and differing external variable names", () => {
    expect(
      validateCatalogs({
        "en-GB": { cart: { count: "{$count}", empty: "Empty" } },
        "de-DE": { cart: { count: "{$total}", title: "Warenkorb" } },
      })
    ).toMatchObject([
      {
        code: "variable-mismatch",
        key: "cart.count",
        locale: "de-DE",
        message: expect.stringContaining("$count from en-GB. Found $total"),
      },
      { code: "missing-key", key: "cart.empty", locale: "de-DE" },
      { code: "extra-key", key: "cart.title", locale: "de-DE" },
    ]);
  });

  it("distinguishes literal dotted keys from nested paths", () => {
    expect(
      validateCatalogs({
        "en-GB": { cart: { count: "Count" }, "cart.count": "Items" },
        "de-DE": { "cart.count": "Artikel" },
      })
    ).toMatchObject([
      {
        code: "missing-key",
        key: "cart.count",
        locale: "de-DE",
        path: ["cart", "count"],
      },
    ]);
  });

  it("reports invalid roots and cyclic leaves", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.child = cyclic;

    expect(validateCatalogs({ "en-GB": [], "de-DE": cyclic })).toMatchObject([
      { code: "invalid-leaf", key: "", locale: "en-GB", path: [] },
      { code: "invalid-leaf", key: "child", locale: "de-DE", path: ["child"] },
    ]);
  });
});

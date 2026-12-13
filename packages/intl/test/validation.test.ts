// Adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import { describe, expect, it } from "vitest";

import {
  catalogMessageError,
  messageVariables,
  validateCatalogs,
} from "../src/index.js";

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

describe("catalogMessageError", () => {
  it("accepts text, escapes and variable references", () => {
    for (const source of [
      "Home",
      "{$name} logo",
      "{$first}–{$last} / {$total} pages",
      "\\{ literal braces \\}",
      "{ $count }",
      "100%",
      "a.b",
      "",
    ]) {
      expect(catalogMessageError(source)).toBeUndefined();
    }
  });

  it("accepts declarations, selection and markup", () => {
    for (const source of [
      ".input {$count :integer}\n.match $count\n0 {{No episodes}}\none {{{$count} episode}}\n* {{{$count} episodes}}",
      ".local $shown = {$count :number maximumFractionDigits=1}\n{{{$shown} points}}",
      ".input {$name :string}\n{{Hello, {$name}}}",
      "{#strong}{$count :integer}{/strong} left",
    ]) {
      expect(catalogMessageError(source)).toBeUndefined();
    }
  });

  it("accepts every function each reader formats with by default", () => {
    for (const source of [
      "{$count :integer}",
      "{$ratio :number}",
      "{$count :offset subtract=1}",
      "{$name :string}",
    ]) {
      expect(catalogMessageError(source)).toBeUndefined();
    }
  });

  it("rejects a function some reader lacks by default", () => {
    expect(catalogMessageError("{$at :datetime}")).toContain(
      "':datetime' is not one of the catalog's functions"
    );
    expect(catalogMessageError("{$ratio :percent}")).toContain(":percent");
    expect(
      catalogMessageError(".input {$at :date}\n{{Published {$at}}}")
    ).toContain(":date");
  });

  it("rejects the old bare {name} interpolation", () => {
    expect(catalogMessageError("Notifications, {count} unread")).toContain(
      "'{count}' formats to the literal text 'count'"
    );
    expect(catalogMessageError("Searched for {|a b|}")).toContain(
      "literal text 'a b'"
    );
  });

  it("accepts a literal a function or a declaration takes", () => {
    expect(catalogMessageError("{|1234| :integer} views")).toBeUndefined();
    expect(
      catalogMessageError(".local $unit = {|pages|}\n{{{$count} {$unit}}}")
    ).toBeUndefined();
  });

  it("reports the syntax and data model errors messageformat raises", () => {
    expect(catalogMessageError("a } b")).toContain("parse-error");
    expect(catalogMessageError("{$name")).toContain("Missing");
    expect(catalogMessageError("a \\n b")).toContain("bad-escape");
    expect(catalogMessageError("{$}")).toContain("empty-token");
    expect(
      catalogMessageError(
        ".input {$count :integer}\n.match $count\none {{1 item}}"
      )
    ).toContain("missing-fallback");
  });
});

describe("messageVariables", () => {
  it("lists the placeholders of a message in name order", () => {
    expect(messageVariables("{$total} / {$first} pages")).toEqual([
      { name: "first", numeric: false },
      { name: "total", numeric: false },
    ]);
    expect(messageVariables("Home")).toEqual([]);
  });

  it("marks a variable a numeric function takes, wherever it is used", () => {
    expect(
      messageVariables(
        ".input {$count :integer}\n.match $count\none {{{$count} episode by {$name}}}\n* {{{$count} episodes}}"
      )
    ).toEqual([
      { name: "count", numeric: true },
      { name: "name", numeric: false },
    ]);
    expect(messageVariables("{$ratio :percent} of {$label :string}")).toEqual([
      { name: "label", numeric: false },
      { name: "ratio", numeric: true },
    ]);
  });

  it("leaves out a local and carries a number back to what it reads", () => {
    expect(
      messageVariables(
        ".local $n = {$count}\n.local $m = {$n}\n{{{$m :number}}}"
      )
    ).toEqual([{ name: "count", numeric: true }]);
  });

  it("includes a variable that only an option reads", () => {
    expect(
      messageVariables("{$value :number maximumFractionDigits=$digits}")
    ).toEqual([
      { name: "digits", numeric: false },
      { name: "value", numeric: true },
    ]);
  });

  it("throws on a syntax or data model error", () => {
    expect(() => messageVariables("{$count")).toThrow();
    expect(() => messageVariables(".match $count\n* {{{$count}}}")).toThrow();
  });
});

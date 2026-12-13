// Adapted from publira/publira, licensed under Apache-2.0. See NOTICE.

import { afterEach, describe, expect, it, vi } from "vitest";

import { formatMessageSource } from "../src/format.js";

describe("formatMessageSource", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("substitutes values", () => {
    expect(
      formatMessageSource("{$first} / {$total} pages", "en-US", {
        first: 3,
        total: 12,
      })
    ).toBe("3 / 12 pages");
  });

  it("formats a number in the supplied locale", () => {
    expect(formatMessageSource("{$count}", "en-US", { count: 12_345.5 })).toBe(
      "12,345.5"
    );
    expect(formatMessageSource("{$count}", "de-DE", { count: 12_345.5 })).toBe(
      "12.345,5"
    );
  });

  it("selects by the number a value holds", () => {
    const source =
      ".input {$count :integer}\n.match $count\n0 {{none}}\none {{one}}\n* {{many}}";

    expect(formatMessageSource(source, "en-US", { count: 0 })).toBe("none");
    expect(formatMessageSource(source, "en-US", { count: 1 })).toBe("one");
    expect(formatMessageSource(source, "en-US", { count: 7 })).toBe("many");
  });

  it("formats and selects on a bigint as it does a number", () => {
    const source =
      ".input {$count :integer}\n.match $count\none {{{$count} coin}}\n* {{{$count} coins}}";

    expect(formatMessageSource(source, "en-US", { count: 1n })).toBe("1 coin");
    expect(formatMessageSource(source, "en-US", { count: 12_345n })).toBe(
      "12,345 coins"
    );
    expect(formatMessageSource("{$count}", "en-US", { count: 12_345n })).toBe(
      "12,345"
    );
  });

  it("does not isolate a placeholder, so no bidi controls reach the copy", () => {
    expect(
      formatMessageSource("Hello {$name}!", "en-US", { name: "محمد" })
    ).toBe("Hello محمد!");
  });

  it("formats an unresolved variable as its fallback value", () => {
    expect(
      formatMessageSource("{$first} / {$total}", "en-US", { first: 3 })
    ).toBe("3 / {$total}");
    expect(formatMessageSource("{$name}", "en-US")).toBe("{$name}");
  });

  it("does not report an unresolved variable as a warning", () => {
    const emitWarning = vi.spyOn(process, "emitWarning");
    const warn = vi.spyOn(console, "warn");

    expect(formatMessageSource("Page {$first} of {$total}", "en-US")).toBe(
      "Page {$first} of {$total}"
    );
    expect(emitWarning).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it("resolves escape sequences", () => {
    expect(formatMessageSource("\\{100\\}", "en-US")).toBe("{100}");
    expect(formatMessageSource("C:\\\\Users", "en-US")).toBe("C:\\Users");
  });

  it("returns plain text unchanged", () => {
    expect(formatMessageSource("Home", "en-US", { unused: 1 })).toBe("Home");
  });

  it("throws on a message that is not well-formed MF2", () => {
    expect(() => formatMessageSource("a } b", "en-US")).toThrow();
  });
});

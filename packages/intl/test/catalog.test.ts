import { afterEach, describe, expect, it, vi } from "vitest";

import { bindMessages, formatMessage, getMessage } from "../src/index.js";
import type { MessageTree } from "../src/index.js";

const catalog = {
  greeting: "Hello, {$name}!",
  nav: { home: "Home", profile: "Profile" },
  "nav.home": "Homepage",
  total: "Total: {$amount}",
};

describe("catalog messages", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("interpolates and reads nested own properties", () => {
    expect(getMessage(catalog, "en-GB", "greeting", { name: "Ada" })).toBe(
      "Hello, Ada!"
    );
    expect(getMessage(catalog, "en-GB", "nav.profile")).toBe("Profile");
  });

  it("prefers an own top-level dotted string to the nested value", () => {
    const t = bindMessages(catalog, "en-GB");

    expect(t("nav.home")).toBe("Homepage");
    expect(t.getSource("nav.home")).toBe("Homepage");
  });

  it("resolves dotted leaves in nested namespaces", () => {
    const t = bindMessages(
      {
        nav: {
          home: { title: "Nested title" },
          "home.title": "Welcome, {$name}",
        },
      },
      "en-GB"
    );

    expect(t("nav.home.title", { name: "Ada" })).toBe("Welcome, Ada");
    expect(t.getSource("nav.home.title")).toBe("Welcome, {$name}");
  });

  it("falls back to a dotted namespace when the shorter path has no leaf", () => {
    const t = bindMessages(
      { nav: { home: {} }, "nav.home": { title: "Welcome" } },
      "en-GB"
    );

    expect(t("nav.home.title")).toBe("Welcome");
  });

  it("ignores inherited keys at both lookup levels", () => {
    const tree: MessageTree = {
      nav: { home: "Home" },
    };
    Object.setPrototypeOf(tree, { greeting: "Inherited" });
    Object.setPrototypeOf(tree.nav, { profile: "Inherited" });

    vi.stubEnv("NODE_ENV", "development");
    expect(() => getMessage(tree, "en-GB", "greeting")).toThrow(
      "Unknown message key: greeting"
    );
    expect(() => getMessage(tree, "en-GB", "nav.profile")).toThrow(
      "Unknown message key: nav.profile"
    );
  });

  it("exposes each accessor's formatting locale and raw source", () => {
    const british = bindMessages(catalog, "en-GB");
    const german = bindMessages(catalog, "de-DE");

    expect(british.locale).toBe("en-GB");
    expect(german.locale).toBe("de-DE");
    expect(german.getSource("total")).toBe("Total: {$amount}");
    expect(british("total", { amount: 12_345.5 })).toBe("Total: 12,345.5");
    expect(german("total", { amount: 12_345.5 })).toBe("Total: 12.345,5");
  });

  it("keeps unresolved references in the formatted text", () => {
    expect(bindMessages(catalog, "en-GB")("greeting")).toBe("Hello, {$name}!");
  });

  it("throws for an unknown key or an invalid template in development", () => {
    vi.stubEnv("NODE_ENV", "development");

    expect(() => getMessage(catalog, "en-GB", "missing")).toThrow(
      "Unknown message key: missing"
    );
    expect(() => getMessage(catalog, "en-GB", "nav")).toThrow(
      "Unknown message key: nav"
    );
    expect(() => getMessage(catalog, "en-GB", "")).toThrow(
      "Unknown message key: "
    );
    expect(() => formatMessage("unread } items", "en-GB")).toThrow(
      "parse-error"
    );
  });

  it("returns an unknown key or the original invalid template in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    const broken = bindMessages({ invalid: "unread } items" }, "en-GB");

    expect(getMessage(catalog, "en-GB", "missing")).toBe("missing");
    expect(getMessage(catalog, "en-GB", "{$name}", { name: "Ada" })).toBe(
      "{$name}"
    );
    expect(broken("invalid")).toBe("unread } items");
    expect(broken.getSource("invalid")).toBe("unread } items");
    const dynamic: MessageTree = catalog;
    expect(bindMessages(dynamic, "en-GB").getSource("missing")).toBeUndefined();
  });
});

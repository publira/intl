import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { bindMessages } from "../src/index.js";
import { formatRichMessage } from "../src/react.js";
import type { RichMessageRenderer } from "../src/react.js";

const renderers = {
  emphasis: (children) => <em>{children}</em>,
  link: (children) => <a href="https://help.example.org/guide">{children}</a>,
} satisfies Record<string, RichMessageRenderer>;

it("renders nested elements in the order chosen by each translation", () => {
  const en = bindMessages(
    { help: "Read {#link}the {#emphasis}guide{/emphasis}{/link}." },
    "en-US"
  );
  const de = bindMessages(
    { help: "{#link}Den {#emphasis}Leitfaden{/emphasis}{/link} lesen." },
    "de-DE"
  );

  expect(renderToStaticMarkup(formatRichMessage(en, "help", renderers))).toBe(
    'Read <a href="https://help.example.org/guide">the <em>guide</em></a>.'
  );
  expect(renderToStaticMarkup(formatRichMessage(de, "help", renderers))).toBe(
    '<a href="https://help.example.org/guide">Den <em>Leitfaden</em></a> lesen.'
  );
  expect(de("help")).toBe("Den Leitfaden lesen.");
});

it("selects and interpolates within tagged patterns using the bound locale", () => {
  const t = bindMessages(
    {
      "cart.summary":
        ".input {$count :integer}\n.match $count\none {{{#emphasis}{$count} Artikel für {$name}{/emphasis}}}\n* {{{#emphasis}{$count} Artikel für {$name}{/emphasis} im Warenkorb}}",
      cart: { summary: "Wrong source" },
    },
    "de-DE"
  );

  expect(
    renderToStaticMarkup(
      formatRichMessage(t, "cart.summary", renderers, { count: 1, name: "Ada" })
    )
  ).toBe("<em>1 Artikel für Ada</em>");
  expect(
    renderToStaticMarkup(
      formatRichMessage(t, "cart.summary", renderers, { count: 12_345n })
    )
  ).toBe("<em>12.345 Artikel für {$name}</em> im Warenkorb");
});

it("ignores unknown tags and inherited renderers while preserving nested pairs", () => {
  const t = bindMessages(
    {
      message:
        "{#unknown}a {#emphasis}b{/emphasis}{/unknown} {#toString}c{/toString}",
    },
    "en-US"
  );

  expect(renderToStaticMarkup(formatRichMessage(t, "message", renderers))).toBe(
    "a <em>b</em> c"
  );
});

it("ignores stray and mismatched closers, unclosed openers, and standalone tags", () => {
  const t = bindMessages(
    {
      message:
        "{/link}a {#link}b {#emphasis}c{/link} d{/emphasis} {#emphasis/}e",
    },
    "en-US"
  );

  expect(renderToStaticMarkup(formatRichMessage(t, "message", renderers))).toBe(
    "a b <em>c d</em> e"
  );
});

it("keeps link props in the caller and escapes message text and values", () => {
  const t = bindMessages(
    {
      message:
        "<b>{#link href=$url title=untrusted u:id=custom}{$label}{/link}</b>",
    },
    "en-US"
  );
  const link = vi.fn(renderers.link);

  expect(
    renderToStaticMarkup(
      formatRichMessage(
        t,
        "message",
        { link },
        {
          label: "<img src=x onerror=alert(1)>",
          url: "https://example.com",
        }
      )
    )
  ).toBe(
    '&lt;b&gt;<a href="https://help.example.org/guide">&lt;img src=x onerror=alert(1)&gt;</a>&lt;/b&gt;'
  );
  expect(link).toHaveBeenCalledExactlyOnceWith([
    "<img src=x onerror=alert(1)>",
  ]);
});

it("uses the plain lookup and template fallbacks without swallowing renderer errors", () => {
  const t = bindMessages<Record<string, string>, string>(
    { broken: "a } b", valid: "{#link}help{/link}" },
    "en-US"
  );

  expect(() => formatRichMessage(t, "missing", renderers)).toThrow(
    "Unknown message key: missing"
  );
  expect(() => formatRichMessage(t, "broken", renderers)).toThrow();

  vi.stubEnv("NODE_ENV", "production");
  try {
    expect(formatRichMessage(t, "missing", renderers)).toBe("missing");
    expect(formatRichMessage(t, "broken", renderers)).toBe("a } b");
    const error = new Error("render failed");
    const link = () => {
      throw error;
    };
    expect(() => formatRichMessage(t, "valid", { link })).toThrow(error);
  } finally {
    vi.unstubAllEnvs();
  }
});

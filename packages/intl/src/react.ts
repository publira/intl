import { Fragment, createElement } from "react";
import type { ReactNode } from "react";

import type { MessageAccessor, MessageKey } from "./catalog.js";
import { formatMessageParts, isProduction } from "./format.js";
import type { MessageValues } from "./format.js";

/** Render the translated children of a paired MF2 tag. */
export type RichMessageRenderer = (children: ReactNode) => ReactNode;

type MessageParts = ReturnType<typeof formatMessageParts>;
type Renderers = Readonly<Record<string, RichMessageRenderer | undefined>>;

const renderParts = (parts: MessageParts, renderers: Renderers): ReactNode => {
  const nodes: ReactNode[] = [];
  const openTags: { name: string; start: number; index: number }[] = [];

  for (const [index, part] of parts.entries()) {
    if (part.type !== "markup") {
      if (part.type === "fallback") {
        nodes.push(`{${part.source}}`);
      } else if (part.type === "number") {
        nodes.push(part.parts.map(({ value }) => value).join(""));
      } else {
        nodes.push(String(part.value));
      }
      continue;
    }

    if (part.kind === "open") {
      openTags.push({ index, name: part.name, start: nodes.length });
    } else if (part.kind === "close") {
      const open = openTags.at(-1);
      if (open?.name !== part.name) {
        continue;
      }

      openTags.pop();
      const render = Object.hasOwn(renderers, part.name)
        ? renderers[part.name]
        : undefined;
      if (render) {
        // Replace the children in place. Unhandled tags leave their children intact.
        const children = nodes.splice(open.start);
        nodes.push(
          createElement(Fragment, { key: open.index }, render(children))
        );
      }
    }
  }

  return nodes;
};

/** Format a bound message as React nodes, using caller-owned renderers for paired tags. */
export const formatRichMessage = <TCatalog>(
  t: MessageAccessor<TCatalog>,
  key: MessageKey<NoInfer<TCatalog>>,
  renderers: Renderers,
  values?: MessageValues
): ReactNode => {
  const source = t.getSource(key);
  if (source === undefined) {
    return t(key, values);
  }

  let parts: MessageParts;
  try {
    parts = formatMessageParts(source, t.locale, values);
  } catch (error) {
    if (isProduction()) {
      return source;
    }
    throw error;
  }

  return renderParts(parts, renderers);
};

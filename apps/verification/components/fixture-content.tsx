import { formatRichMessage } from "@publira/intl/react";
import type { ReactNode } from "react";

import { getMessages, Message } from "../lib/i18n";

const guideMarkup = {
  link: (children: ReactNode) => (
    <a href="https://example.invalid/help">{children}</a>
  ),
};

export const FixtureContent = async () => {
  const t = await getMessages({ namespace: "fixtureHelp" });

  return (
    <>
      <h1>
        <Message message="fixtureHeading" values={{ guest: "Ada" }} />
      </h1>
      <p>{formatRichMessage(t, "fixtureGuide", guideMarkup)}</p>
    </>
  );
};

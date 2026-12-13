import { formatRichMessage } from "@publira/intl/react";
import { getClientMessagesProps } from "@publira/intl/server";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Cart, CartMessagesProvider } from "./cart";
import { selectClientMessages } from "./client-catalog";
import { getMessages, loadCatalog, Message, resolveLocale } from "./i18n";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getMessages();
  return { title: t("fixtureTitle") };
};

const guideMarkup = {
  link: (children: ReactNode) => (
    <a href="https://example.invalid/help">{children}</a>
  ),
};

const FixtureContent = async () => {
  const t = await getMessages();

  return (
    <>
      <h1>
        <Message message="fixtureHeading" values={{ guest: "Ada" }} />
      </h1>
      <p>{formatRichMessage(t, "fixtureGuide", guideMarkup)}</p>
    </>
  );
};

const Page = async () => {
  const { catalog, locale } = await loadCatalog(await resolveLocale());

  return (
    <main>
      <FixtureContent />

      <CartMessagesProvider
        {...getClientMessagesProps(locale, selectClientMessages(catalog))}
      >
        <Cart />
      </CartMessagesProvider>
    </main>
  );
};

export default Page;

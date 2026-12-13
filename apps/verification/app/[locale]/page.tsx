import { formatRichMessage } from "@publira/intl/react";
import { getClientMessagesProps } from "@publira/intl/server";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Cart, CartMessagesProvider } from "./cart";
import { selectClientMessages } from "./client-catalog";
import { getPageMessages, loadCatalog, resolveLocale } from "./i18n";
import type { LocaleParams } from "./i18n";

export const generateMetadata = async ({
  params,
}: {
  params: LocaleParams;
}): Promise<Metadata> => {
  const t = await getPageMessages(params);
  return { title: t("fixtureTitle") };
};

const guideMarkup = {
  link: (children: ReactNode) => (
    <a href="https://example.invalid/help">{children}</a>
  ),
};

const Page = async ({ params }: { params: LocaleParams }) => {
  const t = await getPageMessages(params);
  const { catalog } = await loadCatalog(await resolveLocale(params));

  return (
    <main>
      <h1>{t("fixtureHeading", { guest: "Ada" })}</h1>
      <p>{formatRichMessage(t, "fixtureGuide", guideMarkup)}</p>

      <CartMessagesProvider
        {...getClientMessagesProps(t.locale, selectClientMessages(catalog))}
      >
        <Cart />
      </CartMessagesProvider>
    </main>
  );
};

export default Page;

import { getClientMessagesProps } from "@publira/intl/server";
import type { Metadata } from "next";

import { Cart, CartMessagesProvider } from "../../components/cart";
import { FixtureContent } from "../../components/fixture-content";
import { selectClientMessages } from "../../lib/client-catalog";
import { getMessages, loadCatalog, resolveLocale } from "../../lib/i18n";

export const generateMetadata = async (): Promise<Metadata> => {
  const t = await getMessages();
  return { title: t("fixtureTitle") };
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

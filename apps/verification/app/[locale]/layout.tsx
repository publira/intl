import type { ReactNode } from "react";

import { getPageMessages, locales } from "./i18n";
import type { LocaleParams } from "./i18n";

export const dynamicParams = false;

export const generateStaticParams = () => locales.map((locale) => ({ locale }));

const Layout = async ({
  children,
  params,
}: {
  children: ReactNode;
  params: LocaleParams;
}) => {
  const { locale } = await getPageMessages(params);
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
};

export default Layout;

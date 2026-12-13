import type { ReactNode } from "react";

import { getMessages, locales } from "./i18n";

export const dynamicParams = false;

export const generateStaticParams = () => locales.map((locale) => ({ locale }));

const Layout = async ({ children }: { children: ReactNode }) => {
  const { locale } = await getMessages();
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
};

export default Layout;

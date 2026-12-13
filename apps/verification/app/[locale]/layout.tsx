import { getMessages, locales } from "../../lib/i18n";

export const dynamicParams = false;

export const generateStaticParams = () => locales.map((locale) => ({ locale }));

const Layout = async ({ children }: LayoutProps<"/[locale]">) => {
  const { locale } = await getMessages();
  return (
    <html lang={locale}>
      <body>{children}</body>
    </html>
  );
};

export default Layout;

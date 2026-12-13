"use client";

import { createClientMessages } from "@publira/intl/client";

const { ClientMessagesProvider: LocaleProvider, useClientLocale } =
  createClientMessages();

export { LocaleProvider };

export const LocaleDisplay = () => {
  const locale = useClientLocale();
  return <p data-testid="locale">{locale}</p>;
};

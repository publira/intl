"use client";

import { createClientMessages } from "@publira/intl/client";
import { useState } from "react";

import type { ClientCatalog } from "../lib/client-catalog";

const { ClientMessagesProvider: CartMessagesProvider, useClientMessages } =
  createClientMessages<ClientCatalog>();

export { CartMessagesProvider };

export const Cart = () => {
  const t = useClientMessages("fixtureCart");
  const [count, setCount] = useState(0);

  return (
    <section>
      <output>{t("fixtureCounter", { count })}</output>
      <button onClick={() => setCount(count + 1)} type="button">
        Add item
      </button>
    </section>
  );
};

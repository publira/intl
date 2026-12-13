import "server-only";
import type { Catalog } from "./i18n";

export const selectClientMessages = ({ fixtureCart }: Catalog) => ({
  fixtureCart: { fixtureCounter: fixtureCart.fixtureCounter },
});

export type ClientCatalog = ReturnType<typeof selectClientMessages>;

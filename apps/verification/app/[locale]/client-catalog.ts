import "server-only";
import type { catalog } from "./messages/en";

export const selectClientMessages = ({ fixtureCart }: typeof catalog) => ({
  fixtureCart: { fixtureCounter: fixtureCart.fixtureCounter },
});

export type ClientCatalog = ReturnType<typeof selectClientMessages>;

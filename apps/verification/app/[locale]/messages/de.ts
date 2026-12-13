export const locale = "de-DE";

export const catalog = {
  fixtureHeading: "Willkommen, {$guest}!",
  fixtureTitle: "Deutsches Beispiel",
  fixtureGuide: "Lies {#link}die Anleitung{/link}.",
  fixtureCart: {
    fixtureCounter:
      ".local $marker = {|DE_CLIENT_SOURCE_SENTINEL|}\n.input {$count :integer}\n.match $count\n0 {{Dein Warenkorb ist leer}}\none {{{$count} Artikel im Warenkorb}}\n* {{{$count} Artikel in deinem Warenkorb}}",
    fixtureUnusedServer: "DE_SERVER_SOURCE_SENTINEL {$secret}",
  },
};

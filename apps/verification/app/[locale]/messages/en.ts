export const locale = "en-GB";

export const catalog = {
  fixtureHeading: "Welcome, {$guest}!",
  fixtureTitle: "English fixture",
  fixtureGuide: "Read {#link}the guide{/link}.",
  fixtureCart: {
    fixtureCounter:
      ".local $marker = {|EN_CLIENT_SOURCE_SENTINEL|}\n.input {$count :integer}\n.match $count\n0 {{Your basket is empty}}\none {{{$count} item in your basket}}\n* {{{$count} items in your basket}}",
    fixtureUnusedServer: "EN_SERVER_SOURCE_SENTINEL {$secret}",
  },
};

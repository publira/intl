# Intl

`@publira/intl` provides typed message catalogs with Unicode MessageFormat 2 for JavaScript, React, and Next.js App Router.

- [Library documentation](packages/intl/README.md) covers the available APIs and usage examples.
- [App Router verification](apps/verification/README.md) explains how to run the end-to-end tests for the Next.js consumer fixture.

## Development

Open the repository in the Dev Container to set up Node.js and pnpm. Run these commands from the repository root to install dependencies and verify changes.

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm typecheck
pnpm test
```

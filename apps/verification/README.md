# App Router consumer verification

From the repository root, run `pnpm install --frozen-lockfile` and `pnpm verify:app-router`. On a fresh Linux runner, add `--with-deps` to install Chromium's system dependencies as well.

The command packs `@publira/intl`, copies this fixture to a temporary directory, and uses npm to install the archive alongside the fixture's locked dependencies. Playwright starts the production build and checks the prerendered `/de` and `/en` routes and their `/locale-only` counterparts. It checks the HTML, RSC responses from real browser navigation, and browser-loaded JavaScript for unexpected catalog data.

# App Router consumer verification

Run these commands from the repository root:

```sh
pnpm install --frozen-lockfile
pnpm --dir apps/verification exec playwright install --only-shell chromium
pnpm verify:app-router
```

On a fresh Linux runner, add `--with-deps` to the Playwright install command to install Chromium's system dependencies.

Playwright builds and serves the production Next.js fixture with the workspace library. The tests check the prerendered `/de` and `/en` routes and their locale-only counterparts, including the catalog data visible in HTML, navigation RSC responses, and browser-loaded JavaScript.

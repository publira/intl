# Intl Agent Guide

## Workspace

- `packages/intl/` is reserved for the published `@publira/intl` library.
- `apps/verification/` is reserved for the private Next.js App Router fixture that verifies the library as a consumer.

## Setup and verification

Open the Dev Container for Node.js and pnpm. Run `pnpm install` from the repository root to set up dependencies. The Dev Container runs it automatically after creation.

Run these commands from the repository root:

- `pnpm install --frozen-lockfile` verifies the dependency setup.
- `pnpm check` checks lint and formatting without writing changes. Pull request CI runs the same command.
- `pnpm fix` formats files and applies available lint fixes.

The install sets up Lefthook to format and restage eligible files before each commit. The `commit-msg` hook checks the message with commitlint and [`@publira/commitlint-config`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme), whose README lists the rules. When it rejects a message, correct it and commit again. Run `pnpm exec lefthook install` to reinstall the hooks.

## Pull requests

Follow the organization defaults in the shared `create-pr` skill and use the organization pull request template.

The skills CLI manages `.agents/skills/create-pr/`, the relative symlink at `.claude/skills/create-pr`, and `skills-lock.json`. The weekly `publira/agents` update flow runs `npx skills update -p -y` and opens a pull request for changes. Make skill changes upstream in `publira/.github`.

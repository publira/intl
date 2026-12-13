# Intl Agent Guide

## Workspace

- `packages/intl/` is reserved for the published `@publira/intl` library.
- `apps/verification/` is reserved for the private Next.js App Router fixture that verifies the packed library as a consumer.

## Setup and verification

Open the Dev Container for Node.js and pnpm. Run `pnpm install` from the repository root to set up dependencies. The Dev Container runs it automatically after creation.

Run `pnpm install --frozen-lockfile` from the root to verify the dependency setup. The bootstrap currently has no lint, typecheck, test, or build scripts.

## Pull requests

Follow the organization defaults in the shared `create-pr` skill and use the organization pull request template.

The skills CLI manages `.agents/skills/create-pr/`, the relative symlink at `.claude/skills/create-pr`, and `skills-lock.json`. The weekly `publira/agents` update flow runs `npx skills update -p -y` and opens a pull request for changes. Make skill changes upstream in `publira/.github`.

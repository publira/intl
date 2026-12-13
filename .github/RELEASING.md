# Publish @publira/intl

Release Please manages `packages/intl` and creates a `v<version>` tag and a GitHub release when its release PR merges. The Release workflow packs the library once and runs the [App Router fixture](../apps/verification/README.md) against an isolated npm install before publishing the same archive.

## First release

1. Use an npm account with permission to create packages under `@publira` and complete npm's two-factor authentication. Check the logged-in account and the package name on the public registry. For an unpublished name, `npm view` returns an `E404`.

   ```sh
   pnpm whoami --registry=https://registry.npmjs.org
   pnpm access list packages publira --json --registry=https://registry.npmjs.org
   npm view @publira/intl version --registry=https://registry.npmjs.org
   ```

2. Pack the library from the release tag. Install Chromium and verify the archive with the packed-consumer command from a worktree at the same package version. Use the verified archive for the initial public publish.

   ```sh
   pnpm install --frozen-lockfile
   pnpm --dir apps/verification exec playwright install --only-shell chromium
   pnpm --dir packages/intl pack --out ../../dist/publira-intl.tgz
   pnpm test:packed dist/publira-intl.tgz
   pnpm publish ./dist/publira-intl.tgz --access public --no-git-checks --registry=https://registry.npmjs.org
   ```

3. Verify the public npm install. The check installs the exact version from the public registry and compares its integrity with the verified tarball before checking the public exports, declarations, and App Router behavior. Include the install command, supported versions, and a link to the usage guide in the matching GitHub release notes.

   ```sh
   pnpm test:packed dist/publira-intl.tgz --registry
   ```

## Trusted Publishing

Once the package exists, configure a GitHub Actions trusted publisher in the npm settings for `@publira/intl`. Use organization `publira`, repository `intl`, and workflow filename `release.yml`. Leave the environment blank and enable `npm publish`. Set up the connection when the next release is ready, since npm requires a first successful OIDC publish within two days. See the [npm Trusted Publishing guide](https://docs.npmjs.com/trusted-publishers/).

The publish job submits the verified tarball to `https://registry.npmjs.org` using OIDC. If the job fails, rerun the failed job in the original Release run so it uses the same release commit.

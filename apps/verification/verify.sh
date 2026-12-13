#!/usr/bin/env bash
set -euo pipefail

fixture_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
package_dir=$(cd "$fixture_dir/../../packages/intl" && pwd)
work_dir=$(mktemp -d /tmp/intl-app-router.XXXXXXXX)
trap 'rm -rf "$work_dir"' EXIT

archive="$work_dir/publira-intl.tgz"
pnpm --dir "$package_dir" pack --out "$archive"

mkdir "$work_dir/app" "$work_dir/packed"
cp -R "$fixture_dir"/{app,tests,assert-installed.mjs,package.json,package-lock.json,playwright.config.ts,tsconfig.json} "$work_dir/app"

cd "$work_dir/app"
npm ci --ignore-scripts --no-audit --no-fund
npm install --no-save --ignore-scripts --no-audit --no-fund "$archive"

tar -xzf "$archive" -C "$work_dir/packed"
diff -qr "$work_dir/packed/package" node_modules/@publira/intl
node assert-installed.mjs

npm run build
npm exec -- playwright install --only-shell chromium "$@"
npm test

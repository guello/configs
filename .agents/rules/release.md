# CI and releases

Rules for `.github/`, the release flow and the release of a new package.

## CI

- CI runs `pnpm run check` on each push to `main`, pull request and manual run. It uses the Node.js version in `.node-version`.
- CI runs commitlint on the commits of each pull request that Dependabot did not open.
- CI runs `pnpm run test` on Node.js 22.18.0, 24 and 26. The first version is the `engines` minimum.
- CI skips a push of a `chore(release):` commit, because `release.yml` already runs `pnpm run ci` on that commit.

## Release flow

1. On a push to `main`, `release.yml` opens or updates the version pull request. `.github/scripts/release-message.ts` writes its title.
2. `release.yml` pushes with a GitHub app token, so CI starts on the version pull request without a manual approval.
3. After the merge, `release.yml` runs `pnpm run release`: `pnpm run ci`, then `changeset publish` through npm trusted publishing.
4. Then `release.yml` pushes the `<name>@<version>` tags and creates the GitHub releases.

The app token comes from the `RELEASE_APP_CLIENT_ID` variable and the `RELEASE_APP_PRIVATE_KEY` secret.

## New package

npm accepts a trusted publisher only for a package that is on npm. Release a new package in this order:

1. Merge the pull request that adds the package at version `0.0.0` with a changeset.
2. On `main`, publish `0.0.0` with `pnpm --filter <name> publish --access public`. Approve the 2FA request at the link that pnpm prints.
3. If npm stages the version, approve it in the "Staged Packages" tab on npmjs.com.
4. On npmjs.com, add a trusted publisher for GitHub Actions with the repository `guello/configs` and the workflow `release.yml`.
5. On npmjs.com, set "Publishing access" to require 2FA and disallow tokens.
6. Merge the version pull request. `release.yml` publishes the first release, pushes its tag and creates the GitHub release.

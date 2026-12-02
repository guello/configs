# @guello/configs

Shared tool configurations in a single pnpm workspace. Each package has its npm version, changelog, tags and GitHub releases.

## Layout

Each `packages/<name>` folder contains the npm package `@guello/<name>`:

| Folder              | Contents                                                                      |
| ------------------- | ----------------------------------------------------------------------------- |
| `commitlint-config` | commitlint preset for Conventional Commits, and `defineConfig`.               |
| `oxlint-config`     | Oxlint presets `base`, `node` and `react`, and `defineConfig`.                |
| `oxlint-plugin`     | `@guello` plugin with the `func-style` and `no-inferrable-return-type` rules. |
| `oxfmt-config`      | Oxfmt presets `base` and `react`, and `defineConfig`.                         |
| `tsconfig`          | TypeScript presets `base`, `node` and `react` as JSON files.                  |

## Commands

Use the Node.js version in `.node-version` and the pnpm version in the `packageManager` field of `package.json`. Run these commands at the root:

| Command          | Result                                                                             |
| ---------------- | ---------------------------------------------------------------------------------- |
| `pnpm install`   | Installs all packages. Its `prepare` script sets `core.hooksPath` to `.githooks/`. |
| `pnpm check`     | Runs oxfmt, knip, oxlint and tsc on the root and on each package.                  |
| `pnpm test`      | Runs the `test` script of each package: `build`, then Vitest.                      |
| `pnpm run ci`    | Runs `pnpm check`, then `pnpm test`.                                               |
| `pnpm build`     | Runs tsdown and publint, or only `publint --strict` for `tsconfig`.                |
| `pnpm fix`       | Runs the oxlint fixes, then oxfmt. Use this command instead of manual fixes.       |
| `pnpm changeset` | Adds a changeset for the next release of a package.                                |

The Git hooks run `pnpm run check` before a commit, commitlint on the commit message, and `pnpm run ci` before a push.

## Rule files

Before you start a task, read the file in each row that applies:

| Work                                                          | Read                          |
| ------------------------------------------------------------- | ----------------------------- |
| TypeScript in `packages/*`, root configs or `.github/scripts` | `.agents/rules/typescript.md` |
| Tests, fixtures or a new `oxlint-plugin` rule                 | `.agents/rules/testing.md`    |
| CI, releases or a new package                                 | `.agents/rules/release.md`    |

## Dependencies

- The root `devDependencies` hold the repository tools. Each package holds its build and test tools.
- When more than one package uses a tool, get its version from the strict catalog in `pnpm-workspace.yaml`.
- Set the minimum of each peer range to the lowest version that passes the package tests.
- Before you lower a peer minimum, run the package tests on the new minimum version.

## Commits and changesets

- `commitlint.config.ts` sets the commit types, scopes and header length. Read it before you write a commit message.
- When a pull request changes a package, add a changeset with `pnpm changeset`.
- When a pull request changes a range in `dependencies` or `peerDependencies`, add a changeset. This also applies to Dependabot pull requests.
- A pull request that changes only documentation or tests needs no changeset.

## Boundaries

- Do not add npm tokens to the repository.
- Publish from a local machine only version `0.0.0` of a new package. `release.yml` publishes all other versions.
- oxfmt, oxlint, knip and tsc own format and style. Do not restate their rules in a review.

# @guello/configs

Shared configurations for TypeScript projects.

| Package                                                     | Version                                                                                                                                              | Description                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [`@guello/commitlint-config`](./packages/commitlint-config) | [![npm](https://img.shields.io/npm/v/@guello/commitlint-config?labelColor=%23333C46&color=red)](https://npmjs.com/package/@guello/commitlint-config) | Commitlint configuration for Conventional Commits and a canonical commit format. |
| [`@guello/oxfmt-config`](./packages/oxfmt-config)           | [![npm](https://img.shields.io/npm/v/@guello/oxfmt-config?labelColor=%23333C46&color=red)](https://npmjs.com/package/@guello/oxfmt-config)           | Oxfmt presets for clean formatting and organized imports.                        |
| [`@guello/oxlint-config`](./packages/oxlint-config)         | [![npm](https://img.shields.io/npm/v/@guello/oxlint-config?labelColor=%23333C46&color=red)](https://npmjs.com/package/@guello/oxlint-config)         | Oxlint configuration with strict type-aware and correctness rules.               |
| [`@guello/oxlint-plugin`](./packages/oxlint-plugin)         | [![npm](https://img.shields.io/npm/v/@guello/oxlint-plugin?labelColor=%23333C46&color=red)](https://npmjs.com/package/@guello/oxlint-plugin)         | Oxlint rules for function declarations and return types.                         |
| [`@guello/tsconfig`](./packages/tsconfig)                   | [![npm](https://img.shields.io/npm/v/@guello/tsconfig?labelColor=%23333C46&color=red)](https://npmjs.com/package/@guello/tsconfig)                   | TypeScript configs with strict checks and erasable syntax.                       |

## Develop and contribute

This repository is a pnpm workspace. It uses the Node.js version in `.node-version` and the pnpm version specified in the `packageManager` field of `package.json`.

```sh
pnpm install
pnpm run ci
```

`pnpm run ci` runs Oxfmt, Oxlint, Knip, the type checks and tests of each package.

To release an update, add a changeset with `pnpm changeset`. The release workflow opens a version pull request and publishes the packages to npm.

## License

[MIT](./LICENSE)

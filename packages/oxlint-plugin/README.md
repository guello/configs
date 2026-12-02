# @guello/oxlint-plugin

[![npm](https://img.shields.io/npm/v/@guello/oxlint-plugin?labelColor=%23333C46&color=red)](https://npmjs.com/package/@guello/oxlint-plugin) [![CI](https://github.com/guello/configs/actions/workflows/ci.yml/badge.svg)](https://github.com/guello/configs/actions/workflows/ci.yml)

[Oxlint](https://oxc.rs/docs/guide/usage/linter) plugin: function style and inferrable return types.

| Rule                                                                                                                                              | Description                                                                                 | Fixable | Version |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------- | ------- |
| [`@guello/func-style`](https://github.com/guello/configs/blob/main/packages/oxlint-plugin/docs/rules/func-style.md)                               | Use `function` declarations at module scope and `const` arrow functions in function bodies. | 🛠️      | 0.1.0   |
| [`@guello/no-inferrable-return-type`](https://github.com/guello/configs/blob/main/packages/oxlint-plugin/docs/rules/no-inferrable-return-type.md) | Remove a return type when TypeScript infers the same type.                                  | 🛠️ 💡   | 0.1.0   |

<details>
<summary>Legend for Fixable column</summary>

| Icon | Meaning                                             |
| ---- | --------------------------------------------------- |
| 🛠️   | Auto-fix available                                  |
| 💡   | Suggestion available                                |
| ⚠️🛠️ | Dangerous auto-fix available                        |
| ⚠️💡 | Dangerous suggestion available                      |
| 🚧   | Possible auto-fix or suggestion not yet implemented |

</details>

## Installation

```sh
pnpm add -D @guello/oxlint-plugin oxlint
```

## Usage

Add the plugin and its rules to your configuration.

`oxlint.config.ts`

```ts
import { defineConfig } from 'oxlint'

export default defineConfig({
  jsPlugins: ['@guello/oxlint-plugin'],
  rules: {
    '@guello/func-style': 'error',
    '@guello/no-inferrable-return-type': 'error',
  },
})
```

`.oxlintrc.json`

```json
{
  "jsPlugins": ["@guello/oxlint-plugin"],
  "rules": {
    "@guello/func-style": "error",
    "@guello/no-inferrable-return-type": "error"
  }
}
```

## License

[MIT](./LICENSE)

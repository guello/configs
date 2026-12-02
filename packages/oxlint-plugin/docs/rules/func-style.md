# @guello/func-style

> [!NOTE]
> 🛠️ An auto-fix is available for this rule for some violations.

## What it does

Makes sure that functions at module scope are `function` declarations, and that functions in a function body are `const` arrow functions.

## Why is this bad?

JavaScript hoists a `function` declaration. Thus, you can call it at module scope before its declaration. In a function body, a `const` arrow function keeps the `this` of the outer function, and you can call it only after its declaration. With one style for each scope, the style of a function tells the reader where you can call it. It also tells which `this` the function uses.

## Examples

Examples of **incorrect** code for this rule:

```ts
export const parse = (text: string) => JSON.parse(text)

export const format = function (value: number) {
  return value.toFixed(2)
}

export function load() {
  function read() {
    return '{}'
  }
  return read()
}

export default () => {}
```

Examples of **correct** code for this rule:

```ts
export function parse(text: string) {
  return JSON.parse(text)
}

export function format(value: number) {
  return value.toFixed(2)
}

export function load() {
  const read = () => '{}'
  return read()
}

export default function main() {}
```

## Auto-fix

`oxlint --fix` replaces a `const` arrow function at module scope with a `function` declaration.

It does not replace the arrow function in these conditions:

- The arrow function reads `this` at module scope.
- The declaration has more than one variable.
- A comment is between `const` and the arrow function.

You must manually correct each function that `oxlint --fix` does not replace.

## Ignored functions

The rule does not report these functions:

- A function in a variable with a type annotation, such as `const handler: Handler = () => {}`.
- A function in a `let` or `var` variable, or in a call, such as `memo(() => null)`.
- A generator function.
- A `function` that uses `this` or `arguments`.
- In a function body, a `function` with a `this` parameter or an assertion signature, because an arrow function cannot have them.
- In a function body, a `function` with overloads, or a `function` that the code uses before its declaration.
- A `function` declaration in a block at module scope.

## How to use

To **enable** this rule using the config file, you can use:

`oxlint.config.ts`

```ts
import { defineConfig } from 'oxlint'

export default defineConfig({
  jsPlugins: ['@guello/oxlint-plugin'],
  rules: {
    '@guello/func-style': 'error',
  },
})
```

`.oxlintrc.json`

```json
{
  "jsPlugins": ["@guello/oxlint-plugin"],
  "rules": {
    "@guello/func-style": "error"
  }
}
```

## Version

This rule was added in v0.1.0.

## References

- [Rule source](../../src/rules/func-style.ts)
- [Rule tests](../../test/rules/func-style.test.ts)

# @guello/no-inferrable-return-type

> [!NOTE]
> 🛠️ 💡 An auto-fix and a suggestion are available for this rule.

## What it does

Reports a return type when TypeScript infers the same type for the function.

The rule examines only these return types: `string`, `number`, `boolean`, `bigint`, `symbol` and `null`, arrays of these types, `void`, and promises of all these types. It does not report other return types, such as `Result<T>`. A type such as `Result<T>` tells the reader what the function returns, and TypeScript can infer a different type.

## Why is this bad?

A return type that is the same as the inferred type gives no more information. If the function body returns a different type, you must also replace the return type.

## Examples

Examples of **incorrect** code for this rule:

```ts
import { writeFile } from 'node:fs/promises'

function area(width: number, height: number): number {
  return width * height
}

function greet(name: string): string {
  return `Hello, ${name}`
}

async function save(path: string, text: string): Promise<void> {
  await writeFile(path, text)
}
```

Examples of **correct** code for this rule:

```ts
function area(width: number, height: number) {
  return width * height
}

// TypeScript infers "open" | "closed"
function label(open: boolean): string {
  return open ? 'open' : 'closed'
}

// TypeScript infers any
function parse(text: string): string {
  return JSON.parse(text)
}

// TypeScript infers the type predicate `value is string`
function isText(value: unknown): boolean {
  return typeof value === 'string'
}
```

## Configuration

This rule accepts a configuration object with the following properties:

### exact

type: `boolean`

default: `true`

With `true`, the rule reports a return type only when the function body shows that TypeScript infers the same type. `oxlint --fix` removes these return types. The rule cannot find the type of each return value. Thus, it does not report some return types, although TypeScript infers the same type for them.

Examples of **correct** code for this rule with the default `{ "exact": true }` option:

```ts
/* @guello/no-inferrable-return-type: ["error", { "exact": true }] */

// TypeScript infers number, but the rule cannot read the type of a call
function total(prices: number[]): number {
  return prices.reduce((sum, price) => sum + price, 0)
}
```

With `false`, the rule reports all keyword return types and gives a suggestion, not an auto-fix. After the removal, TypeScript can infer a different type. For `JSON.parse(text)`, it infers `any`, not `string`. To apply the suggestions, use `oxlint --fix-suggestions`. Then use `tsc` to find type errors.

Examples of **incorrect** code for this rule with the `{ "exact": false }` option:

```ts
/* @guello/no-inferrable-return-type: ["error", { "exact": false }] */

// After the suggestion, TypeScript infers any
function parse(text: string): string {
  return JSON.parse(text)
}

function total(prices: number[]): number {
  return prices.reduce((sum, price) => sum + price, 0)
}
```

### allowExported

type: `boolean`

default: `isolatedDeclarations` of `tsconfig.json`

When `isolatedDeclarations` is on, each exported function must have a return type. The rule reads the nearest `tsconfig.json` and the configurations that it extends. If `isolatedDeclarations` is on, the rule does not report exported functions. With `true`, the rule does not report exported functions. With `false`, it reports them. These two values replace the `isolatedDeclarations` value of `tsconfig.json`.

Examples of **incorrect** code for this rule with the `{ "allowExported": true }` option:

```ts
/* @guello/no-inferrable-return-type: ["error", { "allowExported": true }] */

function double(value: number): number {
  return value * 2
}
```

Examples of **correct** code for this rule with the `{ "allowExported": true }` option:

```ts
/* @guello/no-inferrable-return-type: ["error", { "allowExported": true }] */

export function area(width: number, height: number): number {
  return width * height
}
```

## Conditions

With `exact: true`, the rule reports a return type only when the function body shows that TypeScript infers the same type. The return values are the arguments of the `return` statements in the function. The rule ignores `return` statements in inner functions. An arrow function with an expression body has that expression as its only return value. Each branch of a conditional expression is a return value. For a value in parentheses, the rule examines only the value.

The rule does not accept a return value with `satisfies`, because `satisfies` gives a contextual type to the value.

Each return value must be one of the values in this table:

| Type      | Values                                                                                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `string`  | A string literal, a template literal, `String(x)`, `a + b` with one `string` operand, `x as string`                                                                                              |
| `number`  | A number literal such as `1` or `-1`, `Number(x)`, unary `+`, `-`, `~`, `++` and `--`, a binary arithmetic or bitwise operator other than `+`, `a + b` with two `number` operands, `x as number` |
| `bigint`  | A bigint literal, `BigInt(x)`, unary `-`, `~`, `++` and `--`, a binary arithmetic or bitwise operator other than `+` and `>>>`, `a + b` with two `bigint` operands, `x as bigint`                |
| `boolean` | `true`, `false`, `!x`, `delete x`, `==`, `!=`, `===`, `!==`, `<`, `<=`, `>`, `>=`, `in`, `instanceof`, `Boolean(x)`, `x as boolean`                                                              |
| `symbol`  | `Symbol(x)`, `Symbol.for(x)`, `x as symbol`                                                                                                                                                      |

The rule does not report `null` return types, because TypeScript infers `any` for `return null` when `strictNullChecks` is off.

An operand of a type is a value in this table for that type, or a parameter or variable with that type annotation. The rule accepts `String`, `Number`, `Boolean`, `BigInt` and `Symbol` only when they refer to the global functions.

For `string`, `number` and `bigint`, if all return values are literals, they must have the same value. TypeScript widens one literal type to its keyword type, but it keeps a union of different literal types, such as `"a" | "b"`.

For `boolean`, a function with parameters and one return value must not return the result of `==`, `!=`, `===`, `!==`, `in`, `instanceof` or `!`. TypeScript can infer a type predicate, such as `x is string`, for these functions.

Each part of a return value must have a type that is not the inferred return type of a function. If a part gets its type from an inferred return type, the removal can make a cycle of functions with no return types. TypeScript then infers `any`. The rule accepts these parts:

- Literals, operators, conversion calls, and property access on accepted parts.
- `as` and `satisfies` with a basic type.
- Global names, such as `Math` and `Infinity`.
- Parameters with no type annotation or a basic type annotation, and with no default value or an accepted default value.
- `const` variables with an accepted initializer.
- Variables with a basic type annotation, and with no initializer or an accepted initializer.

A basic type has only keyword types, literal types, arrays, unions and intersections. A type reference, such as `Rect` or `ReturnType<typeof f>`, can refer to the inferred type of a function. The rule does not accept destructured parameters, rest parameters, or a parameter or variable that the code assigns again. It also does not accept `this`, imports, `await`, `new` expressions, and calls other than conversion calls.

The function must have no contextual type if one of these conditions is correct:

- TypeScript must widen a literal type to get the return type.
- A return value is a template literal with substitutions.
- The return type is an array type.

A callback such as `pick(() => 1)` can keep the literal type `1` when `pick` has a type parameter that extends a union with literal members. A template literal can also keep a type such as `` `a${string}` ``. An array literal can keep a type such as `1[]`. The rule accepts these functions without a contextual type:

- A function declaration or a class method.
- A function in a variable with no type annotation, or in an object literal or array literal in that variable.
- A function in `export default`.

For `void`, the function must not return a value. One of these conditions must also be correct:

- The function is a function declaration, a class method or an accessor.
- The body has a `return` statement with no value.
- A path goes to the end of the body.

TypeScript infers `never` for an arrow function, a function expression or an object method if no path goes to the end of its body. A call to a function that returns `never` also stops a path. Thus, the rule does not accept call statements on the path. It also does not accept a `throw` statement, a `switch` statement or a condition with `true` or `false` on the path. The rule does not accept `void` for an arrow function with an expression body.

For `Promise<void>` and `Promise<T>`, the function must be async. `Promise<void>` uses the conditions for `void`. For `Promise<T>`, each return value must be a value for `T`.

For `T[]` and `Array<T>`, each return value must be an array literal with one or more elements and no spread or holes. Each element must be a value for `T`. Different literals are permitted here, because TypeScript widens the elements of an array literal.

The rule does not accept other values, such as identifiers, property access, `await`, `&&`, `||`, `??` and other calls. It does not report these return types, although TypeScript can infer the same type for them.

The rule ignores overloaded functions, recursive functions and functions with no body. With `exact: true`, it also ignores a getter with a setter of the same name, because TypeScript then uses the type of the setter parameter.

## Limits

The conditions are correct only for code that `tsc` accepts. For example, `a * b` can give `number` or `bigint`. The rule accepts it for the two return types, because `tsc` shows an error when the operands do not agree with the return type.

## How to use

To **enable** this rule using the config file, you can use:

`oxlint.config.ts`

```ts
import { defineConfig } from 'oxlint'

export default defineConfig({
  jsPlugins: ['@guello/oxlint-plugin'],
  rules: {
    '@guello/no-inferrable-return-type': 'error',
  },
})
```

`.oxlintrc.json`

```json
{
  "jsPlugins": ["@guello/oxlint-plugin"],
  "rules": {
    "@guello/no-inferrable-return-type": "error"
  }
}
```

## Version

This rule was added in v0.1.0.

## References

- [Rule source](../../src/rules/no-inferrable-return-type/index.ts)
- [Rule tests](../../test/rules/no-inferrable-return-type.test.ts)

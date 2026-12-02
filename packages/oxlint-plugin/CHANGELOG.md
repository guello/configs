# @guello/oxlint-plugin

## 0.3.0

### Minor Changes

- 094dde3: The rule `no-inferrable-return-type` now reports a return type only when the function body shows that TypeScript infers the exact same type. `oxlint --fix` can now remove these types automatically. The rule does not report other return types, such as `string` for `JSON.parse(text)`, because TypeScript can infer a different type. Set `exact: false` to report all keyword return types with a suggestion, as in 0.2.1.
- 094dde3: Each `func-style` message shows the function name when the function has a name. Each `no-inferrable-return-type` message shows the return type. Each message also tells how to correct the problem. The location of each report is the function name, the return type or `export default`, and not the full declaration. If a report moves to a different line, you must move its `oxlint-disable-next-line` comment to the line above the report.

## 0.2.1

### Patch Changes

- 5ed8759: `no-inferrable-return-type` reports only keyword return types, such as `string`, `boolean[]` and `Promise<void>`. It preserves named types such as `Result<T>`, because they can set a contract that inference loses.

## 0.2.0

### Minor Changes

- 4b72ac0: `no-inferrable-return-type` allows exported return types when the nearest `tsconfig.json` turns on `isolatedDeclarations`. Set `allowExported` to ignore the tsconfig value.

## 0.1.0

### Minor Changes

- f2db67f: Add the `@guello/func-style` and `@guello/no-inferrable-return-type` rules.

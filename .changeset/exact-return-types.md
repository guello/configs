---
'@guello/oxlint-plugin': minor
---

The rule `no-inferrable-return-type` now reports a return type only when the function body shows that TypeScript infers the exact same type. `oxlint --fix` can now remove these types automatically. The rule does not report other return types, such as `string` for `JSON.parse(text)`, because TypeScript can infer a different type. Set `exact: false` to report all keyword return types with a suggestion, as in 0.2.1.

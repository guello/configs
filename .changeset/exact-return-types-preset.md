---
'@guello/oxlint-config': minor
---

With `@guello/no-inferrable-return-type`, the presets report only the return types that TypeScript infers as the same exact type. `oxlint --fix` removes these types automatically. To report all keyword return types again, set the option `exact: false`.

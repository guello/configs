# @guello/oxlint-config

## 0.3.0

### Minor Changes

- 094dde3: With `@guello/no-inferrable-return-type`, the presets report only the return types that TypeScript infers as the same exact type. `oxlint --fix` removes these types automatically. To report all keyword return types again, set the option `exact: false`.

### Patch Changes

- 2cf0b90: When you set both `node` and `react`, the error from `defineConfig` now tells that you cannot use the two presets together.
- Updated dependencies [094dde3]
- Updated dependencies [094dde3]
  - @guello/oxlint-plugin@0.3.0

## 0.2.0

### Minor Changes

- 669a30e: The `react` preset reports parent folder imports, such as `../utils`, and `.js`, `.jsx`, `.ts` and `.tsx` import extensions. Use a path alias such as `@/` instead of a parent folder.

## 0.1.1

### Patch Changes

- Updated dependencies [4b72ac0]
  - @guello/oxlint-plugin@0.2.0

## 0.1.0

### Minor Changes

- f2db67f: Add the `defineConfig` factory and the `base`, `node` and `react` presets. The presets load the `@guello/oxlint-plugin` rules.

### Patch Changes

- Updated dependencies [f2db67f]
  - @guello/oxlint-plugin@0.1.0

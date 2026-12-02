# Tests

Rules for tests and fixtures in `packages/*/test`, and for a new `oxlint-plugin` rule.

- Each package keeps its Vitest tests in `test/`.
- Rule tests use `RuleTester`. Preset tests run the tool CLI on the files in `test/fixtures/`.
- Each `oxlint-plugin` rule has a Markdown file in `docs/rules/` and a row in the README table. `test/docs.test.ts` checks both.
- Do not give a fixture config the default file name of its tool, such as `oxlint.config.ts`. The root loads a config with a default name as a nested config.
- `packages/oxlint-config/test/fixtures/tsconfig.json` keeps the default name, because the type-aware rules read the nearest `tsconfig.json`.

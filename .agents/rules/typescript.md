# TypeScript

Rules for TypeScript in `packages/*`, in the root `*.config.ts` files and in `.github/scripts/`.

## Runtime and sources

- Code in `packages/*/src` must run on Node.js 22.18.0, the `engines` minimum. Do not use an API that Node.js 22.18.0 does not have.
- The root `commitlint`, `oxlint` and `oxfmt` configs call `defineConfig` from package sources, and `tsconfig.json` extends `packages/tsconfig/node.json`.
- From source, the `oxlint-config` presets load the `oxlint-plugin` source, so the root lint needs no build of the plugin.
- From `dist`, the `oxlint-config` presets load the built plugin.

## Functions

- At module scope, use `function` declarations.
- In function bodies, use `const` arrows. The `func-style` rule reports other forms.
- Omit a return type that TypeScript can infer.
- The `no-inferrable-return-type` rule reports keyword return types, such as `string` and `Promise<void>`, when TypeScript infers the same type.
- Keep the return types that `isolatedDeclarations` needs.
- Keep type predicates, and return types with `undefined` for code paths that return no value.

## JSDoc

- Give each export and each option a JSDoc. Write it for the users of the package.
- In the JSDoc of an export, say what the export is or returns.
- In the JSDoc of an option, say what the option changes.
- Do not write implementation details or `{type}` braces in a JSDoc.
- Do not add a JSDoc tag that only repeats the signature.
- Give `defineConfig` one `@example`.
- Give `defineConfig` and each preset an `@see {@link <url> | <label>}` to its README section.

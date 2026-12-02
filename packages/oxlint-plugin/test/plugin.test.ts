import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { lint, root } from './lint.ts'

describe('plugin', () => {
  it('loads the built rules with the package name', async () => {
    const cwd = join(root, 'test', 'fixtures')
    const report = await lint(cwd, ['--config', 'fixture.config.ts', '.'])
    expect(
      report.diagnostics.map(({ code, filename }) => `${filename} ${code}`).toSorted(),
    ).toStrictEqual([
      'failing.ts @guello(func-style)',
      'failing.ts @guello(no-inferrable-return-type)',
    ])
  })
})

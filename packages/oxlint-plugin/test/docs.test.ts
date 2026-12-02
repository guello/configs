import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

import type { Rule } from '@oxlint/plugins'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import plugin from '../src/index.ts'
import { lint, root } from './lint.ts'

interface Heading {
  depth: number
  line: number
  text: string
}

interface CodeBlock {
  code: string
  heading: string
  label: string
  lang: string
  line: number
}

interface Example extends CodeBlock {
  extension: string
  kind: string
  options: unknown[]
}

type Page = ReturnType<typeof parse>

const PREFIX = '@guello'
const DOCS_URL = 'https://github.com/guello/configs/blob/main/packages/oxlint-plugin/docs/rules'
const LABEL =
  /^Examples of \*\*(incorrect|correct)\*\* code for this rule(?: with the (?:default )?`(.+)` option)?:$/
const CONFIGURATION = 'This rule accepts a configuration object with the following properties:'
const SECTIONS = ['What it does', 'Why is this bad?', 'Examples', 'Configuration']
const GENERATED = ['How to use', 'Version', 'References']
const EXTENSIONS: Record<string, string> = { js: 'js', jsx: 'jsx', ts: 'ts', tsx: 'tsx' }
const NOTICES: Record<string, string> = {
  '🛠️': 'An auto-fix is available for this rule.',
  '💡': 'A suggestion is available for this rule.',
  '🛠️ 💡': 'An auto-fix and a suggestion are available for this rule.',
}

const rules = Object.entries(plugin.rules).toSorted(([a], [b]) => a.localeCompare(b))

function parse(markdown: string) {
  const lines = markdown.split('\n')
  const headings: Heading[] = []
  const blocks: CodeBlock[] = []
  let fence: Omit<CodeBlock, 'code'> | undefined
  let heading = ''
  let label = ''
  for (const [index, line] of lines.entries()) {
    if (fence) {
      if (line !== '```') continue
      blocks.push({ ...fence, code: lines.slice(fence.line, index).join('\n') })
      fence = undefined
      continue
    }
    const open = /^```(\w*)$/.exec(line)
    if (open) {
      fence = { heading, label, lang: open[1] ?? '', line: index + 1 }
      label = ''
      continue
    }
    if (/^\s*(?:`{3,}|~{3,})/.test(line)) {
      throw new Error(
        `Line ${index + 1}: open each code block with three backticks and a language.`,
      )
    }
    const title = /^(#{1,6}) (.+)$/.exec(line)
    if (title) {
      const [, hashes = '', text = ''] = title
      headings.push({ depth: hashes.length, line: index, text })
      heading = text
      label = ''
      continue
    }
    if (line.trim()) label = line
  }
  if (fence) throw new Error(`Line ${fence.line}: the code block has no end fence.`)
  return { blocks, headings, lines }
}

async function readPage(name: string) {
  return parse(await readFile(join(root, 'docs', 'rules', `${name}.md`), 'utf8'))
}

function range(page: Page, heading: Heading) {
  const next = page.headings.find(item => item.line > heading.line && item.depth <= heading.depth)
  return [heading.line + 1, next?.line ?? page.lines.length] as const
}

function section(page: Page, title: string) {
  const heading = page.headings.find(item => item.depth === 2 && item.text === title)
  if (!heading) return ''
  const [start, end] = range(page, heading)
  return page.lines.slice(start, end).join('\n').trim()
}

function options({ meta }: Rule) {
  const schema = meta?.schema
  const [first] = Array.isArray(schema) ? schema : []
  return first?.properties ?? {}
}

function icons({ meta }: Rule) {
  return [meta?.fixable && '🛠️', meta?.hasSuggestions && '💡'].filter(Boolean).join(' ')
}

function readExample(name: string, block: CodeBlock) {
  const at = `Line ${block.line}:`
  const label = LABEL.exec(block.label)
  if (!label) return `${at} "${block.label}" is not an Oxlint example label.`
  const extension = EXTENSIONS[block.lang]
  if (!extension) return `${at} an example must be a js, jsx, ts or tsx code block.`
  const [, kind = '', option] = label
  const marker = `/* ${PREFIX}/${name}: `
  const [first = ''] = block.code.split('\n')
  const comment =
    first.startsWith(marker) && first.endsWith(' */') ? first.slice(marker.length, -3) : undefined
  if (!option && !comment) return { ...block, extension, kind, options: [] }
  const mismatch = `${at} the label and the config comment on the first line must show the same options.`
  if (!option || !comment) return mismatch
  const [severity, ...values] = JSON.parse(comment) as unknown[]
  if (severity !== 'error' || !isDeepStrictEqual(values, [JSON.parse(option)])) return mismatch
  return { ...block, extension, kind, options: values }
}

function readExamples(name: string, page: Page) {
  return page.blocks
    .filter(block => block.heading !== 'How to use')
    .map(block => readExample(name, block))
}

async function exists(path: string) {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

function howToUse(name: string) {
  return [
    'To **enable** this rule using the config file, you can use:',
    '',
    '`oxlint.config.ts`',
    '',
    '```ts',
    "import { defineConfig } from 'oxlint'",
    '',
    'export default defineConfig({',
    "  jsPlugins: ['@guello/oxlint-plugin'],",
    '  rules: {',
    `    '${PREFIX}/${name}': 'error',`,
    '  },',
    '})',
    '```',
    '',
    '`.oxlintrc.json`',
    '',
    '```json',
    '{',
    '  "jsPlugins": ["@guello/oxlint-plugin"],',
    '  "rules": {',
    `    "${PREFIX}/${name}": "error"`,
    '  }',
    '}',
    '```',
  ].join('\n')
}

describe('docs', () => {
  let dir = ''

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'oxlint-plugin-docs-'))
  })

  afterAll(async () => {
    await rm(dir, { force: true, recursive: true })
  })

  it('has one page for each rule', async () => {
    const files = await readdir(join(root, 'docs', 'rules'))
    expect(files.toSorted()).toStrictEqual(rules.map(([name]) => `${name}.md`))
  })

  it('lists each rule in the README table', async () => {
    const readme = await readFile(join(root, 'README.md'), 'utf8')
    const rows = readme
      .split('\n')
      .filter(line => line.startsWith(`| [\`${PREFIX}/`))
      .map(line =>
        line
          .split('|')
          .slice(1, -1)
          .map(cell => cell.trim()),
      )
    const expected = await Promise.all(
      rules.map(async ([name, rule]) => {
        const version = section(await readPage(name), 'Version')
        return [
          `[\`${PREFIX}/${name}\`](${DOCS_URL}/${name}.md)`,
          rule.meta?.docs?.description,
          icons(rule),
          version.replace(/^This rule was added in v(.+)\.$/, '$1'),
        ]
      }),
    )
    expect(rows).toStrictEqual(expected)
  })

  describe.each(rules)('%s', (name, rule) => {
    let page: Page

    beforeAll(async () => {
      page = await readPage(name)
    })

    it('sets meta.docs.url to the page', () => {
      expect(rule.meta?.docs?.url).toBe(`${DOCS_URL}/${name}.md`)
    })

    it('starts with the title and the fix notice from the rule meta', () => {
      const text = NOTICES[icons(rule)]
      const notice = text ? ['> [!NOTE]', `> ${icons(rule)} ${text}`, ''] : []
      const expected = [`# ${PREFIX}/${name}`, '', ...notice, '## What it does']
      const actual = page.lines
        .slice(0, expected.length)
        .map(line => line.replace(/ for some violations\.$/, '.'))
      expect(actual).toStrictEqual(expected)
    })

    it('uses the section order of an Oxlint rule page', () => {
      const titles = page.headings.filter(item => item.depth === 2).map(item => item.text)
      const configured = Object.keys(options(rule)).length > 0
      const head = SECTIONS.filter(title => configured || title !== 'Configuration')
      const custom = titles.slice(head.length, -GENERATED.length)
      expect(page.headings.filter(item => item.depth === 1)).toHaveLength(1)
      expect([...titles.slice(0, head.length), ...titles.slice(-GENERATED.length)]).toStrictEqual([
        ...head,
        ...GENERATED,
      ])
      expect(custom.filter(title => [...SECTIONS, ...GENERATED].includes(title))).toStrictEqual([])
    })

    it('documents the type and default of each option', () => {
      const configuration = page.headings.find(
        item => item.depth === 2 && item.text === 'Configuration',
      )
      const [start, end] = configuration ? range(page, configuration) : [0, 0]
      const documented = page.headings
        .filter(item => item.depth === 3 && item.line > start && item.line < end)
        .map(item => {
          const [type, value = ''] = page.lines.slice(...range(page, item)).filter(Boolean)
          return `${item.text}: ${type}, ${value.split(' ')[0]}`
        })
      const expected = Object.entries(options(rule)).map(
        ([option, schema]) => `${option}: type: \`${String(schema.type)}\`, default:`,
      )
      expect(page.lines.slice(start, end).find(Boolean)).toBe(
        configuration ? CONFIGURATION : undefined,
      )
      expect(documented.toSorted()).toStrictEqual(expected.toSorted())
    })

    it('uses the Oxlint label for each example', () => {
      const results = readExamples(name, page)
      const problems = results.filter(item => typeof item === 'string')
      const sequence = results
        .filter(item => typeof item !== 'string')
        .map(({ heading, kind, options: values }) => `${heading} ${JSON.stringify(values)} ${kind}`)
      const late = sequence.filter(
        (item, index) =>
          item.endsWith(' incorrect') &&
          sequence.slice(0, index).includes(item.replace(/incorrect$/, 'correct')),
      )
      expect(problems).toStrictEqual([])
      expect(late).toStrictEqual([])
      expect(sequence).toContain('Examples [] incorrect')
      expect(sequence).toContain('Examples [] correct')
    })

    it('reports each incorrect example and no correct example', async () => {
      const groups = new Map<string, Example[]>()
      for (const example of readExamples(name, page).filter(item => typeof item !== 'string')) {
        const key = JSON.stringify(example.options)
        groups.set(key, [...(groups.get(key) ?? []), example])
      }
      const results = await Promise.all(
        [...groups].map(async ([key, examples], group) => {
          const cwd = join(dir, `${name}-${group}`)
          const files = examples.map((example, index) => `${index}.${example.extension}`)
          const config = {
            categories: { correctness: 'off' },
            jsPlugins: [join(root, 'dist', 'index.mjs')],
            rules: { [`${PREFIX}/${name}`]: ['error', ...(JSON.parse(key) as unknown[])] },
          }
          await mkdir(cwd, { recursive: true })
          await writeFile(join(cwd, 'config.json'), JSON.stringify(config))
          await writeFile(join(cwd, 'tsconfig.json'), '{}')
          await Promise.all(
            examples.map((example, index) =>
              writeFile(join(cwd, `${index}.${example.extension}`), example.code),
            ),
          )
          const report = await lint(cwd, ['--config', 'config.json', ...files])
          const { diagnostics } = report
          const strays = diagnostics
            .filter(item => !files.includes(item.filename))
            .map(item => `${item.filename}: ${item.message}`)
          const counted =
            report.number_of_files === files.length
              ? []
              : [`oxlint linted ${report.number_of_files} of ${files.length} files.`]
          const problems = examples.flatMap((example, index) => {
            const found = diagnostics.filter(item => item.filename === files[index])
            const reports = found.filter(item => item.code === `${PREFIX}(${name})`).length
            const errors = found.filter(item => item.code !== `${PREFIX}(${name})`)
            const expected = example.kind === 'incorrect' ? reports > 0 : reports === 0
            return [
              ...errors.map(item => `Line ${example.line}: ${item.message}`),
              ...(expected
                ? []
                : [
                    `Line ${example.line}: the ${example.kind} example must have ${example.kind === 'incorrect' ? 'one or more reports' : 'no reports'}, but it has ${reports}.`,
                  ]),
            ]
          })
          return [strays, counted, problems]
        }),
      )
      expect(results.flat(2)).toStrictEqual([])
    })

    it('ends with the generated sections', async () => {
      const source = (await exists(join(root, 'src', 'rules', `${name}.ts`)))
        ? `${name}.ts`
        : `${name}/index.ts`
      const links = [...page.lines.join('\n').matchAll(/\]\((\.{1,2}\/[^)#]*)/g)].map(
        ([, link = '']) => link,
      )
      expect(section(page, 'How to use')).toBe(howToUse(name))
      expect(section(page, 'Version')).toMatch(/^This rule was added in v\d+\.\d+\.\d+\.$/)
      expect(section(page, 'References')).toBe(
        [
          `- [Rule source](../../src/rules/${source})`,
          `- [Rule tests](../../test/rules/${name}.test.ts)`,
        ].join('\n'),
      )
      const missing = await Promise.all(
        links.map(async link => ((await exists(join(root, 'docs', 'rules', link))) ? [] : [link])),
      )
      expect(missing.flat()).toStrictEqual([])
    })
  })
})

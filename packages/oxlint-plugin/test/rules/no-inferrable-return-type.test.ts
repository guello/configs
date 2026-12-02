import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { RuleTester } from 'oxlint/plugins-dev'
import { afterAll, describe, it } from 'vitest'

import { noInferrableReturnType } from '../../src/rules/no-inferrable-return-type/index.ts'

RuleTester.describe = describe
RuleTester.it = it

const root = await mkdtemp(join(tmpdir(), 'no-inferrable-return-type-'))
afterAll(() => rm(root, { recursive: true, force: true }))

const configs = {
  'isolated/tsconfig.json': `{
    // Comments, URLs in strings and trailing commas are valid in a tsconfig.
    "$schema": "https://json.schemastore.org/tsconfig",
    /* Block comment */
    "compilerOptions": { "isolatedDeclarations": true, },
  }`,
  'relative/tsconfig.json': '{ "extends": "../isolated/tsconfig" }',
  'package/tsconfig.json': '{ "extends": "shared/strict" }',
  'package/node_modules/shared/package.json': '{ "exports": { "./strict": "./strict.json" } }',
  'package/node_modules/shared/strict.json':
    '{ "compilerOptions": { "isolatedDeclarations": true } }',
  'array/tsconfig.json': '{ "extends": ["../isolated/tsconfig.json", "./off.json"] }',
  'array/off.json': '{ "compilerOptions": { "isolatedDeclarations": false } }',
  'override/tsconfig.json':
    '{ "extends": "../isolated/tsconfig.json", "compilerOptions": { "isolatedDeclarations": false } }',
}

await Promise.all(
  Object.entries(configs).map(async ([path, text]) => {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), text)
  }),
)

const tester = new RuleTester({
  cwd: root,
  languageOptions: { sourceType: 'module', parserOptions: { lang: 'ts' } },
})

const exportedParse = 'export function parse(text: string): number { return Number(text) }'
const exportedParseFixed = 'export function parse(text: string) { return Number(text) }'

function fixed(code: string, output: string) {
  return { code, output, errors: [{ messageId: 'inferred' }] }
}

function removal(code: string, output: string) {
  return {
    code,
    options: [{ exact: false }],
    errors: [{ messageId: 'inferrable', suggestions: [{ messageId: 'remove', output }] }],
  }
}

tester.run('no-inferrable-return-type', noInferrableReturnType, {
  valid: [
    'export function double(value: number) { return value * 2 }',
    'export const triple = (value: number) => value * 3',
    'export function isText(value: unknown): value is string { return typeof value === "string" }',
    'export function assert(value: unknown): asserts value {}',
    'export function fail(message: string): never { throw new Error(message) }',
    'export function find(items: string[]): string | undefined { if (items.length > 0) return items[0]; return }',
    'export async function load(): Promise<string | undefined> { return }',
    'export function pick(value: string): string\nexport function pick(value: number): number\nexport function pick(value: string | number): string | number { return value }',
    'export class Box { pick(value: string): string\n  pick(value: number): number\n  pick(value: string | number): string | number { return value } }',
    'export abstract class Shape { abstract area(): number }',
    'export declare function declared(): number',
    'export interface Api { get(): number }',
    'export type Get = () => number',
    'export function factorial(value: number): number { return value <= 1 ? 1 : value * factorial(value - 1) }',
    'export const walk = (depth: number): number => (depth > 0 ? walk(depth - 1) : 0)',
    'export class Tree { depth(): number { return this.depth() + 1 } }',
    'export function parse(text: string): unknown { return JSON.parse(text) }',
    'export function load(): Result<Config> { return { ok: true, value: config } }',
    'export function plugin(): Plugin { return { apply(compiler) {} } }',
    'export function names(): readonly string[] { return [] }',
    'export function label(): string | null { return null }',
    'export function schema(): Record<string, unknown> { return {} }',
    'export async function fetchJson<T>(url: string): Promise<T> { return (await fetch(url)).json() }',
    'export function* count(): Generator<number> { yield 1 }',
    'export function label(open: boolean): string { return open ? "open" : "closed" }',
    'export function sign(value: number): number { return value > 0 ? 1 : -1 }',
    'export function parse(text: string): string { return JSON.parse(text) }',
    'export function add(a: number, b: any): number { return a + b }',
    'export function next(count?: number): number { return count + 1 }',
    'export function wrap(text: string): string { const String = (value: string) => value; return String(text) }',
    'export function names(): string[] { return [] }',
    'export function copy(items: string[]): string[] { return [...items] }',
    'export function maybe(flag: boolean): number { if (flag) return; return 1 }',
    'export async function read(): Promise<string> { return await load() }',
    'export function save(): Promise<void> { return Promise.resolve() }',
    '[1].map((value): number => value)',
    'pick((): number => 1)',
    'check((): boolean => true)',
    'export const typed: () => number = (): number => 1',
    'export const fail = (): void => { throw new Error("x") }',
    'export const stop = (): void => { process.exit(1) }',
    'export const log = (): void => console.info(1)',
    'export const api = { fail(): void { throw new Error("x") } }',
    'export const wait = (): void => { while (true) {} }',
    'export const spin = (): void => { for (;;) {} }',
    'export const check = (): void => { if (true) throw new Error("x") }',
    'export const cleanup = (): void => { try {} finally { throw new Error("x") } }',
    'export const route = (key: string): void => { switch (key) { default: break } }',
    'export const reject = async (): Promise<void> => { throw new Error("x") }',
    'export function isEmpty(text: string): boolean { return text.length === 0 }',
    'export function invert(flag: boolean): boolean { return !flag }',
    'export function isString(x: string | number): boolean { return typeof x === "string" }',
    'export const notNull = (x: string | null): boolean => x !== null',
    'export function isDate(x: Date | string): boolean { return x instanceof Date }',
    `[1].map((value): string => \`\${value}\`)`,
    `pick((): string => \`a\${text}\`)`,
    'pick((): number[] => [1])',
    'export class Pair { get x(): string { return "a" } set x(value: string | number) {} }',
    'export const pair = { get x(): string { return "a" }, set x(value: string | number) {} }',
    'function a(n: number): number { return b(n) * 2 }\nfunction b(n: number): number { return n > 0 ? a(n - 1) * 2 : 1 }',
    'function a(n: number) { return b(n) * 2 }\nexport function b(n: number): number { return n * 2 + a(n) }',
    'export function scale(value: number): number { const factor = compute(); return value * factor }',
    'export function shift(value: number): number { value = next(); return value * 2 }',
    'import { LIMIT } from "./limits"\nexport function scale(value: number): number { return value * LIMIT }',
    'export class Counter { count = 1; next(): number { return this.count + 1 } }',
    'export function size(n = compute()): number { return n * 2 }',
    'export function pair(): number[] { return [1, 2] satisfies [number, number] }',
    'export function ones(): number[] { return [1] satisfies (1 | 2)[] }',
    `export function prefix(x: string): string { return \`a\${x}\` satisfies \`a\${string}\` }`,
    'export function letter(): string { return "a" satisfies string }',
    'const ok = () => flip(1)\nexport function flip(n: number): number { const count: number | undefined = ok(); return (count ?? n) * 2 }',
    'declare const value: ReturnType<typeof read>\nexport function read(): string { return String(value) }',
    'export function area(rect: Rect): number { return rect.width * rect.height }',
    'type Size = ReturnType<typeof area>\nexport function area({ width }: { width: Size }): number { return width * 2 }',
    'type Size = ReturnType<typeof sum>\nexport function sum(...sizes: Size[]): number { return sizes[0] * 2 }',
    'type Size = ReturnType<typeof scale>\nexport function scale(): number { return (1 as Size) * 2 }',
    'type Size = ReturnType<typeof scale>\nexport function scale(): number { const unit = 1 as Size; return unit * 2 }',
    'export function nothing(): null { return null }',
    'export function empty(value: unknown): null { return value as null }',
    'export function nulls(): null[] { return [null] }',
    {
      code: 'export function parse(text: string): number { return Number(text) }',
      options: [{ allowExported: true }],
    },
    {
      code: 'export const parse = (text: string): number => Number(text)',
      options: [{ allowExported: true }],
    },
    {
      code: 'export default function parse(text: string): number { return Number(text) }',
      options: [{ allowExported: true }],
    },
    {
      code: 'export class Parser { parse(text: string): number { return Number(text) } }',
      options: [{ allowExported: true }],
    },
    {
      code: 'export const api = { parse(text: string): number { return Number(text) } }',
      options: [{ allowExported: true }],
    },
    {
      code: 'function parse(text: string): number { return Number(text) }\nexport { parse }',
      options: [{ allowExported: true }],
    },
    {
      code: 'const parse = (text: string): number => Number(text)\nexport default parse',
      options: [{ allowExported: true }],
    },
    { code: exportedParse, filename: join(root, 'isolated', 'index.ts') },
    { code: exportedParse, filename: join(root, 'isolated', 'src', 'lib', 'index.ts') },
    { code: exportedParse, filename: join(root, 'relative', 'index.ts') },
    { code: exportedParse, filename: join(root, 'package', 'index.ts') },
  ],
  invalid: [
    {
      code: 'async function save(path: string): Promise<void> { await write(path) }',
      output: 'async function save(path: string) { await write(path) }',
      errors: [
        { messageId: 'inferred', data: { type: 'Promise<void>' }, column: 33, endColumn: 48 },
      ],
    },
    {
      code: 'function parse(text: string): string { return JSON.parse(text) }',
      options: [{ exact: false }],
      errors: [
        {
          messageId: 'inferrable',
          data: { type: 'string' },
          suggestions: [
            {
              messageId: 'remove',
              data: { type: 'string' },
              output: 'function parse(text: string) { return JSON.parse(text) }',
            },
          ],
        },
      ],
    },
    fixed(
      'export function double(value: number): number { return value * 2 }',
      'export function double(value: number) { return value * 2 }',
    ),
    fixed(
      'export const triple = (value: number): number => value * 3',
      'export const triple = (value: number) => value * 3',
    ),
    fixed(
      'export const save = async (): Promise<void> => {}',
      'export const save = async () => {}',
    ),
    fixed(
      'export class Box { size(): number { return 1 } }',
      'export class Box { size() { return 1 } }',
    ),
    fixed(
      'export class Box { get size(): number { return 1 } }',
      'export class Box { get size() { return 1 } }',
    ),
    fixed(
      'export const api = { size(): number { return 1 } }',
      'export const api = { size() { return 1 } }',
    ),
    fixed(
      'export function flags(): Array<boolean> { return [true] }',
      'export function flags() { return [true] }',
    ),
    fixed(
      'export async function read(): Promise<string> { return "" }',
      'export async function read() { return "" }',
    ),
    fixed(
      'export function log(): void { console.info(1) }',
      'export function log() { console.info(1) }',
    ),
    fixed(
      `export function greet(name: string): string { return \`Hi \${name}\` }`,
      `export function greet(name: string) { return \`Hi \${name}\` }`,
    ),
    fixed(
      'export function same(flag: boolean): string { return flag ? "a" : `a` }',
      'export function same(flag: boolean) { return flag ? "a" : `a` }',
    ),
    fixed(
      'export function shout(flag: boolean, text: string): string { return flag ? text + "!" : "a" }',
      'export function shout(flag: boolean, text: string) { return flag ? text + "!" : "a" }',
    ),
    fixed(
      'export function next(count: number): number { return count + 1 }',
      'export function next(count: number) { return count + 1 }',
    ),
    fixed(
      'export function step(count: number, size: number = 1): number { return count + size }',
      'export function step(count: number, size: number = 1) { return count + size }',
    ),
    fixed(
      'export function negative(): number { return -1 }',
      'export function negative() { return -1 }',
    ),
    fixed(
      'export function twice(value: bigint): bigint { return value * 2n }',
      'export function twice(value: bigint) { return value * 2n }',
    ),
    fixed(
      'export function greater(a: number, b: number): boolean { return a > b }',
      'export function greater(a: number, b: number) { return a > b }',
    ),
    fixed(
      'export function ready(): boolean { return state === 1 }',
      'export function ready() { return state === 1 }',
    ),
    fixed(
      'export function isText(x: string | number): boolean { if (x === 1) return false; return typeof x === "string" }',
      'export function isText(x: string | number) { if (x === 1) return false; return typeof x === "string" }',
    ),
    fixed(
      'const LIMIT = 10\nexport function scale(value: number): number { return value * LIMIT }',
      'const LIMIT = 10\nexport function scale(value: number) { return value * LIMIT }',
    ),
    fixed(
      'export function area(radius: number): number { return Math.PI * radius ** 2 }',
      'export function area(radius: number) { return Math.PI * radius ** 2 }',
    ),
    fixed(
      'export function total(prices: readonly number[]): number { const tax: number = 2; return prices.length * tax }',
      'export function total(prices: readonly number[]) { const tax: number = 2; return prices.length * tax }',
    ),
    fixed(
      'export class Pair { get x(): string { return "a" } set y(value: string) {} }',
      'export class Pair { get x() { return "a" } set y(value: string) {} }',
    ),
    fixed(
      'export function id(): symbol { return Symbol("id") }',
      'export function id() { return Symbol("id") }',
    ),
    fixed(
      'export function key(): symbol { return Symbol.for("key") }',
      'export function key() { return Symbol.for("key") }',
    ),
    removal(
      'export function nothing(): null { return null }',
      'export function nothing() { return null }',
    ),
    fixed(
      'const TAU = 2 * Math.PI\nexport function turn(radius: number): number { return TAU * radius - TAU }',
      'const TAU = 2 * Math.PI\nexport function turn(radius: number) { return TAU * radius - TAU }',
    ),
    fixed(
      'export function text(value: unknown): string { return String(value) }',
      'export function text(value: unknown) { return String(value) }',
    ),
    fixed(
      'export function cast(value: unknown): string { return value as string }',
      'export function cast(value: unknown) { return value as string }',
    ),
    fixed(
      'export function grid(): string[][] { return [["a"], ["b"]] }',
      'export function grid() { return [["a"], ["b"]] }',
    ),
    fixed(
      'export async function pairs(): Promise<boolean[]> { return [true, false] }',
      'export async function pairs() { return [true, false] }',
    ),
    fixed(
      'export const finish = (done: boolean): void => { if (done) return; work() }',
      'export const finish = (done: boolean) => { if (done) return; work() }',
    ),
    fixed(
      'export const notify = (items: string[]): void => { for (const item of items) send(item) }',
      'export const notify = (items: string[]) => { for (const item of items) send(item) }',
    ),
    fixed(
      'export const flush = async (): Promise<void> => { await save() }',
      'export const flush = async () => { await save() }',
    ),
    fixed(
      'export class Box { fail(): void { throw new Error("x") } }',
      'export class Box { fail() { throw new Error("x") } }',
    ),
    fixed('[1].map((value): string => String(value))', '[1].map((value) => String(value))'),
    fixed(
      'check((flag: boolean): boolean => (flag ? true : false))',
      'check((flag: boolean) => (flag ? true : false))',
    ),
    fixed('export const count = (): number => 1', 'export const count = () => 1'),
    fixed('export default (): number => 1', 'export default () => 1'),
    {
      ...fixed(
        'export function outer() { function inner(): number { return 1 }\n  return inner() }',
        'export function outer() { function inner() { return 1 }\n  return inner() }',
      ),
      options: [{ allowExported: true }],
    },
    {
      ...fixed(
        'function local(): number { return 1 }\nexport const value = local()',
        'function local() { return 1 }\nexport const value = local()',
      ),
      options: [{ allowExported: true }],
    },
    { ...fixed(exportedParse, exportedParseFixed), filename: join(root, 'array', 'index.ts') },
    { ...fixed(exportedParse, exportedParseFixed), filename: join(root, 'override', 'index.ts') },
    { ...fixed(exportedParse, exportedParseFixed), filename: join(root, 'none', 'index.ts') },
    {
      ...fixed(exportedParse, exportedParseFixed),
      filename: join(root, 'isolated', 'index.ts'),
      options: [{ allowExported: false }],
    },
    removal(
      'export function names(): string[] { return [] }',
      'export function names() { return [] }',
    ),
    removal(
      'export function label(open: boolean): string { return open ? "open" : "closed" }',
      'export function label(open: boolean) { return open ? "open" : "closed" }',
    ),
    removal('[1].map((value): number => value)', '[1].map((value) => value)'),
    {
      ...removal(exportedParse, exportedParseFixed),
      filename: join(root, 'isolated', 'index.ts'),
      options: [{ allowExported: false, exact: false }],
    },
  ],
})

import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { afterAll, beforeAll, expect, test } from 'vitest'

// Spawn the split ESM entrypoint, keeping @mdxe/cli-core and Cucumber external like the published bin.
const pkg = fileURLToPath(new URL('../', import.meta.url))
const dir = mkdtempSync(join(pkg, '.gherkin-cli-'))
const feature = 'Feature: Orders\n  Scenario: Read an order\n    When I read order 9\n    Then I see its total\n'
const fenced = ['# Orders', '', '```gherkin', feature.trimEnd(), '```', ''].join('\n')

beforeAll(async () => {
  await build({
    entryPoints: [join(pkg, 'src/cli.ts')],
    outdir: dir,
    bundle: true,
    splitting: true,
    platform: 'node',
    format: 'esm',
    target: 'es2022',
    packages: 'external',
  })
  writeFileSync(join(dir, 'orders.feature'), feature)
  writeFileSync(join(dir, 'orders.feature.md'), '# Feature: Orders\n## Scenario: Read an order\n- When I read order 9\n- Then I see its total\n')
  writeFileSync(join(dir, 'orders.mdx'), fenced + '\nimport "./does-not-exist.js"\n\n```js script\nthrow Error("never execute")\n```\n')
  for (const name of ['orders.md', 'orders.mdxld', 'orders.js']) writeFileSync(join(dir, name), fenced)
  writeFileSync(join(dir, 'invalid.feature'), 'Scenario: Outside a feature\n  Then I see its total\n')
})
afterAll(() => rmSync(dir, { recursive: true, force: true }))

function run(...args: string[]) {
  const child = spawnSync(process.execPath, ['cli.js', 'gherkin', ...args], {
    cwd: dir,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, NO_COLOR: '1' },
    timeout: 10_000,
  })
  if (child.error) throw child.error
  return child
}

test.each(['orders.mdx', 'orders.md', 'orders.mdxld', 'orders.feature', 'orders.feature.md'])(
  'compiles %s as data and prints the full JSON result without a verdict',
  (file) => {
    const { status, stdout, stderr } = run(file, '--json')
    expect(stderr).toBe('')
    expect(status).toBe(0)
    const result = JSON.parse(stdout)
    expect(result.uri).toBe(join(dir, file))
    expect(result.documents).toHaveLength(1)
    expect(result.documents[0].ast.feature.name).toBe('Orders')
    expect(result.documents[0].pickles[0].name).toBe('Read an order')
    expect(result.cases).toHaveLength(1)
    expect(result.cases[0]).toMatchObject({
      name: 'Read an order',
      line: file.includes('.feature') ? 2 : 5,
      steps: [{ text: 'I read order 9' }, { text: 'I see its total' }],
    })
    expect(result).not.toHaveProperty('passed')
    expect(result).not.toHaveProperty('verdict')
  }
)

test('text lists the source location and makes compilation scope explicit', () => {
  const { status, stdout, stderr } = run('orders.mdx', '--format', 'text')
  expect(status).toBe(0)
  expect(stderr).toBe('')
  expect(stdout).toContain('compiled only')
  expect(stdout).toContain('orders.mdx:5\tRead an order')
})

test.each([
  { args: [], exit: 2, code: 'USAGE' },
  { args: ['orders.mdx', 'orders.md'], exit: 2, code: 'USAGE' },
  { args: ['orders.mdx', '--watch'], exit: 2, code: 'USAGE' },
  { args: ['orders.js'], exit: 2, code: 'USAGE' },
  { args: ['.'], exit: 2, code: 'USAGE' },
  { args: ['invalid.feature'], exit: 2, code: 'USAGE' },
  { args: ['absent.feature'], exit: 3, code: 'NOT_FOUND' },
])('reports $args as $code only on stderr', ({ args, exit, code }) => {
  const { status, stdout, stderr } = run('--json', ...args)
  expect(status).toBe(exit)
  expect(stdout).toBe('')
  const { error } = JSON.parse(stderr)
  expect(error.code).toBe(code)
  if (args[0] === 'invalid.feature') expect(error.message).toContain('invalid.feature:1')
})

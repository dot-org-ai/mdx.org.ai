// Run with node --test tests/spec.integration.mjs after building mdxe and linking digital-specs.
// Exercises the public ESM entrypoints and the real CLI, including registration across packages.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'
import * as compiler from 'digital-specs/feature'
import { parse, stringify } from 'mdxld'
import { compileSpec } from 'mdxe/spec'

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'mdxe-spec-'))
after(() => rmSync(temp, { recursive: true, force: true }))
const launch = readFileSync(new URL('../examples/launch.mdx', import.meta.url), 'utf8')
function run(...args) {
  const child = spawnSync(process.execPath, [cli, 'spec', ...args], {
    cwd: temp, encoding: 'utf8', env: { PATH: process.env.PATH, NO_COLOR: '1' }, timeout: 10000,
  })
  if (child.error) throw child.error
  return child
}

test('linked frontmatter survives MDXLD, the compiler, and the CLI with both examples intact', () => {
  const feature = parse(launch, { mode: 'flat' }).data
  const source = stringify(parse(launch)) + '\nimport "./does-not-exist.js"\n\n<DoNotExecute />\n'
  const result = compileSpec(source, { uri: 'launch.mdx', compiler })
  assert.deepEqual(result.feature, feature)
  assert.deepEqual(result.cases.map(c => c.steps[2].text), [
    'the post API returns the title "Doors open Friday"',
    'the post API returns the title "Doors open Monday"',
  ])
  const { $context, $id, $type, ...compact } = feature
  assert.equal($type, 'Feature')
  assert.equal($context, 'https://schema.org.ai')
  assert.equal($id, 'https://example.com/specs/launch-announcement')
  for (const [uri, contents, expected] of [
    ['launch.mdx', source, feature],
    ['launch.yaml', launch.split('---\n')[1], feature],
    ['launch.json', JSON.stringify(feature), feature],
    ['launch.feature', result.gherkin, compact],
  ]) {
    writeFileSync(join(temp, uri), contents)
    const child = run(uri, '--json')
    assert.equal(child.status, 0, child.stderr)
    assert.deepEqual(JSON.parse(child.stdout), expected)
  }
  const text = run('launch.mdx', '--format', 'text')
  assert.equal(text.status, 0, text.stderr)
  assert.match(text.stdout, /2 cases.*No steps ran/)
})

test('only an explicit registry can supply a versioned assertion', () => {
  const input = [
    'feature: Response time',
    'vocabulary: [timing@1]',
    'scenarios:',
    '  - scenario: Load',
    '    then:',
    '      - use: timing/below@1',
    '        with: { milliseconds: 150 }',
  ].join('\n')
  const assertions = { 'timing/below@1': { inputs: { milliseconds: 'number' }, then: 'latency is below <milliseconds>ms' } }
  const uri = 'load.yml'
  writeFileSync(join(temp, uri), input)
  writeFileSync(join(temp, 'assertions.json'), JSON.stringify(assertions))
  const result = compileSpec(input, { uri, compiler, assertions })
  assert.equal(result.cases[0].steps[0].text, 'latency is below 150ms')
  const ok = run(uri, '--assertions', 'assertions.json', '--json')
  assert.equal(ok.status, 0, ok.stderr)
  assert.deepEqual(JSON.parse(ok.stdout), result.feature)
  assert.match(run(uri, '--json').stderr, /Unknown assertion/)
  writeFileSync(join(temp, 'bad-registry.yml'), 'name: first\nname: duplicate')
  assert.match(run(uri, '--assertions', 'bad-registry.yml', '--json').stderr, /bad-registry.yml:/)
})

test('invalid inputs produce no feature and no execution', () => {
  writeFileSync(join(temp, 'weaker.mdx'), launch.replace('feature:', 'approved: true\nfeature:'))
  writeFileSync(join(temp, 'dupe.json'), '{"then":"pass","then":"changed"}')
  for (const args of [['weaker.mdx'], ['dupe.json'], ['launch.mdx', '--watch'], ['launch.mdx', '--assertions'], ['foo.ts'], []]) {
    const child = run(...args, '--json')
    assert.equal(child.status, 2, child.stderr)
    assert.equal(child.stdout, '')
    assert.equal(JSON.parse(child.stderr).error.code, 'USAGE')
  }
})

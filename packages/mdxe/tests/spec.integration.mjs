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
    cwd: temp,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, NO_COLOR: '1' },
    timeout: 10000,
  })
  if (child.error) throw child.error
  return child
}

test('linked frontmatter survives MDXLD, the compiler, and the CLI with both examples intact', () => {
  const feature = parse(launch, { mode: 'flat' }).data
  const prefixed = '\uFEFF' + launch
  assert.deepEqual(parse(prefixed, { mode: 'flat' }).data, feature)
  assert.deepEqual(compileSpec(prefixed, { uri: 'launch.mdx', compiler }).feature, feature)
  const source = stringify(parse(launch)) + '\nimport "./does-not-exist.js"\n\n<DoNotExecute />\n'
  const result = compileSpec(source, { uri: 'launch.mdx', compiler })
  assert.deepEqual(result.feature, feature)
  function expectedSteps(surface, title, other) {
    return [
      ['given', `I am on the ${surface} site`],
      ['when', 'I read post "launch"'],
      ['then', `the post API returns the title "${title}"`],
      ['then', 'the MCP tool returns the same post and title'],
      ['then', `the HTML home page shows that title and omits "${other}"`],
      ['then', 'the Markdown home page follows the same rule'],
      ['then', 'the JSON home page returns that title'],
    ]
  }
  assert.deepEqual(
    result.cases.map(({ steps }) => steps.map(({ phase, text }) => [phase, text])),
    [expectedSteps('preview', 'Doors open Friday', 'Doors open Monday'), expectedSteps('production', 'Doors open Monday', 'Doors open Friday')]
  )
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

test('inspect a nested assertion as Gherkin or plain steps with the same identity', () => {
  const uri = 'composed.mdx'
  const source = launch
    .replace('    when: I read post "launch"', '    when: { readPost: launch }')
    .replace('      - the post API returns the title "<title>"', '      - use: pages/title@1\n        with: { expected: <title> }')
  const predicates = {
    'pages@1': {
      when: { readPost: 'I read post "<value>"' },
      then: { postTitle: 'the post API returns the title "<value>"' },
    },
  }
  const assertions = {
    'pages/title@1': { inputs: { expected: 'string' }, then: { use: 'pages/post@1', with: { text: '<expected>' } } },
    'pages/post@1': { inputs: { text: 'string' }, then: { postTitle: '<text>' } },
  }
  writeFileSync(join(temp, uri), source)
  writeFileSync(join(temp, 'pages.json'), JSON.stringify(assertions))
  writeFileSync(join(temp, 'predicates.json'), JSON.stringify(predicates))
  const args = [uri, '--predicates', 'predicates.json', '--assertions', 'pages.json']
  const expected = compileSpec(launch, { uri: 'launch.mdx', compiler })
  const resolved = compileSpec(source, { uri, compiler, assertions, predicates })
  assert.deepEqual(resolved.cases, expected.cases)
  assert.deepEqual(JSON.parse(run(...args, '--json').stdout), parse(source, { mode: 'flat' }).data)
  const expanded = run(...args, '--expand', '--format', 'text')
  assert.equal(expanded.status, 0, expanded.stderr)
  assert.equal(expanded.stdout, expected.gherkin)
  assert.deepEqual(JSON.parse(run(...args, '--expand', '--json').stdout), expected.feature)
  for (const invalid of [
    [uri, '--assertions', 'pages.json'],
    [uri, '--predicates', 'predicates.json'],
    [uri, '--predicates', 'predicates.json', '--predicates', 'pages.json'],
    [...args, '--expand', '--expand'],
  ]) {
    const rejected = run(...invalid, '--json')
    assert.equal(rejected.status, 2)
    assert.equal(rejected.stdout, '')
  }
})

test('rejects a rounded integer before expansion and preserves a quoted identifier', () => {
  const id = '9007199254740993'
  const feature = launch.replace('    when: I read post "launch"', '    when: { readPost: ' + id + ' }')
  const args = ['post.mdx', '--predicates', 'post.json', '--expand', '--json']
  writeFileSync(join(temp, 'post.mdx'), feature)
  writeFileSync(join(temp, 'post.json'), JSON.stringify({ 'pages@1': { when: { readPost: { type: 'number', pattern: 'I read post <value>' } } } }))
  const rejected = run(...args)
  assert.equal(rejected.status, 2)
  assert.equal(rejected.stdout, '')
  assert.match(rejected.stderr, /unsafe integer/i)

  writeFileSync(join(temp, 'post.mdx'), feature.replace(id, JSON.stringify(id)))
  writeFileSync(join(temp, 'post.json'), JSON.stringify({ 'pages@1': { when: { readPost: 'I read post <value>' } } }))
  const accepted = run(...args)
  assert.equal(accepted.status, 0, accepted.stderr)
  assert.equal(JSON.parse(accepted.stdout).scenarios[0].when, 'I read post ' + id)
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

import { expect, test, vi } from 'vitest'
import { parse } from 'mdxld'
import { compileSpec, readMapping } from '../src/spec.js'

// The host owns the adapter. Exercise the full installed peer in spec.integration.mjs.
const data = {
  feature: 'Readers',
  vocabulary: ['pages@1'],
  scenarios: [{ scenario: 'Read', then: 'I see the post' }],
}
const gherkin = '@vocabulary(pages:1)\nFeature: Readers\n  Scenario: Read\n    Then I see the post\n'
const compiler = { toGherkin: () => gherkin, fromDocument: () => data }
const front = [
  '---',
  '$context: https://schema.org.ai',
  '$type: Feature',
  '$id: https://example.com/launch',
  'feature: Readers',
  'vocabulary: [pages@1]',
  'scenarios:',
  '  - scenario: Read',
  '    then: I see the post',
  '---',
  '',
].join('\n')
const fence = '```gherkin\n' + gherkin + '```\n'

test('passes complete frontmatter and only host-supplied templates to the renderer', () => {
  const input = front.replaceAll('\n', '\r\n') + 'import "./missing.js"\n\n<NeverRun />\n'
  const assertions = { 'pages/title@1': { then: 'I see the post' } }
  const predicates = { 'pages@1': { when: { read: 'I read <value>' } } }
  const toGherkin = vi.fn(() => gherkin)
  const compiled = compileSpec(input, { uri: 'launch.mdx', compiler: { ...compiler, toGherkin }, assertions, predicates })
  expect(compiled.feature).toEqual(parse(input, { mode: 'flat' }).data)
  expect(toGherkin).toHaveBeenCalledWith(compiled.feature, { assertions, predicates })
  expect(compiled.sourceUri).toBe('launch.mdx')
  expect(compiled.uri).toBe('launch.mdx.generated.feature')
  expect(compiled.cases[0]?.steps[0]).toEqual({ phase: 'then', text: 'I see the post', line: 4 })
  expect(compiled).not.toHaveProperty('verdict')
})

test('passes YAML block scalars to the compiler with the same final line break as MDXLD', () => {
  const input = front.replace('then: I see the post', 'then: |\n      I see the post')
  const result = compileSpec(input, { uri: 'launch.mdxld', compiler })
  expect(result.feature).toEqual(parse(input, { mode: 'flat' }).data)
})

test('projects a single native Gherkin contract and preserves real source lines', () => {
  const uri = 'guide.md'
  const fromDocument = vi.fn(() => data)
  const result = compileSpec('---\n$type: Article\n---\n' + fence, { uri, compiler: { ...compiler, fromDocument } })
  expect(result.feature).toEqual(data)
  expect(result.uri).toBe(uri)
  expect(result.cases[0]?.steps[0]?.line).toBe(8)
  expect(fromDocument).toHaveBeenCalledWith(result.documents[0]?.ast)
})

test.each(['spec.yaml', 'spec.yml', 'spec.json'])('reads plain mappings for %s', (uri) => {
  expect(compileSpec(JSON.stringify(data), { uri, compiler }).feature).toEqual(data)
})

test('keeps safe integer boundaries, decimals and quoted IDs intact', () => {
  const values = [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 0.125, '9007199254740993']
  expect(readMapping(JSON.stringify({ values }), 'examples.json')).toEqual({ values })
})

test.each([
  ['large.yaml', 'scenarios:\n  - then: { chargeCount: 9007199254740993 }', /unsafe integer/i],
  ['large.json', '{"scenarios":[{"then":{"chargeCount":-9007199254740993}}]}', /unsafe integer/i],
  ['large.mdxld', front.replace('I see the post', '{ use: pages/read@1, with: { id: 9007199254740992 } }'), /unsafe integer/i],
  ['both.mdx', front + fence, /Ambiguous contract/],
  ['partial.mdx', '---\n$type: [Feature]\n---\n' + fence, /requires \$type/],
  ['partial.md', '---\nfeature: Test\nvocabulary: [pages@1]\n---\n' + fence, /requires \$type/],
  ['nul.md', front.replace('Readers', 'Read\0ers'), /NUL/],
  ['missing.mdx', front.replace('$type: Feature\n', ''), /requires \$type/],
  ['bad.mdx', front.slice(0, -4), /frontmatter/],
  ['multi.md', fence + '\n' + fence, /Expected one Feature/],
  ['code.ts', 'throw new Error()', /Expected a YAML/],
  ['bad.json', 'feature: article', /JSON|Unexpected token/],
  ['dupe.json', '{"then":"a","then":"b"}', /unique/],
  ['dupe.yaml', 'then: a\nthen: b', /unique/],
  ['sequence.yaml', '- not a feature', /mapping/],
] as const)('rejects %s before calling the adapter', (uri, input, reason) => {
  const toGherkin = vi.fn(() => gherkin)
  expect(() => compileSpec(input, { uri, compiler: { ...compiler, toGherkin } })).toThrow(reason)
  expect(toGherkin).not.toHaveBeenCalled()
})

test('does not fall back to a looser format when the host rejects a document', () => {
  const toGherkin = () => {
    throw Error('Unknown assertion')
  }
  expect(() => compileSpec(front, { uri: 'doc.mdx', compiler: { ...compiler, toGherkin } })).toThrow('doc.mdx: Unknown assertion')
  expect(() => readMapping('---\na: 1\n---\nb: 2', 'multi.yml')).toThrow()
})

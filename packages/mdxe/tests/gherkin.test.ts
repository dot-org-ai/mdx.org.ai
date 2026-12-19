import { expect, test } from 'vitest'
import { compileGherkin } from '../src/gherkin.js'

const mdx = { uri: 'guide.mdx' }
const feature = { uri: 'orders.feature' }
const contract = ['```gherkin', 'Feature: Orders', '  Scenario: Read', '    Then I see the order', '```'].join('\n')

test('multiple top-level fences compile in source order with distinct AST links', () => {
  const source = [contract, '', '## Updates', '', '~~~Gherkin', 'Feature: Changes', '  Scenario: Write', '    Then I see the change', '~~~~'].join('\n')
  const { documents, cases } = compileGherkin(source, mdx)
  expect(documents.map((d) => d.ast.feature?.name)).toEqual(['Orders', 'Changes'])
  expect(cases.map((c) => [c.name, c.line, c.steps[0]?.line])).toEqual([
    ['Read', 3, 4],
    ['Write', 11, 12],
  ])
  const ids = documents.map((d) => d.pickles[0]?.astNodeIds[0])
  expect(ids).toEqual(documents.map((d) => d.ast.feature?.children[0]?.scenario?.id))
  expect(new Set(ids).size).toBe(2)
})

test('YAML, block quotes, nested examples and unrelated code remain inert', () => {
  const examples = [
    '---',
    'example: |',
    ...contract.split('\n').map((s) => '  ' + s),
    '---',
    '',
    ...contract.split('\n').map((s) => '> ' + s),
    '',
    '````markdown',
    contract,
    '````',
    '',
    '```ts test',
    'throw new Error("must not run")',
    '```',
    '',
  ].join('\n')
  expect(() => compileGherkin(examples, mdx)).toThrow('no top-level Gherkin fences')
  const { cases } = compileGherkin(examples + '\n' + contract, mdx)
  expect(cases.map((c) => c.name)).toEqual(['Read'])
})

test('tagged outlines inherit both backgrounds and map expanded steps to the original CRLF lines', () => {
  const source = [
    '# Guide',
    '',
    '~~~gherkin',
    '@api',
    'Feature: Settlement',
    '  Background:',
    '    Given a dealer',
    '  @retry',
    '  Rule: Post once',
    '    Background:',
    '      Given a new key',
    '    @ledger',
    '    Scenario Outline: receipt <id>',
    '      When I send order <id>',
    '        """application/json',
    '        {"id":"<id>"}',
    '        """',
    '      And I retry it',
    '      Then I see entries',
    '        | id   | amount   |',
    '        | <id> | <amount> |',
    '      And it balances',
    '      @sandbox',
    '      Examples:',
    '        | id | amount |',
    '        | A  | 42     |',
    '        | B  | 84     |',
    '~~~',
  ].join('\r\n')
  const { documents, cases } = compileGherkin(source, mdx)
  expect(documents[0]?.pickles.map((p) => p.location?.line)).toEqual([26, 27])
  expect(cases.map((c) => [c.name, c.line, c.scenarioLine, c.exampleLine])).toEqual([
    ['receipt A', 26, 13, 26],
    ['receipt B', 27, 13, 27],
  ])
  expect(cases[1]?.tags).toEqual(['@api', '@retry', '@ledger', '@sandbox'])
  expect(cases[1]?.steps).toEqual([
    { text: 'a dealer', line: 7, phase: 'given' },
    { text: 'a new key', line: 11, phase: 'given' },
    { text: 'I send order B', line: 14, phase: 'when', mediaType: 'application/json', docString: '{"id":"B"}' },
    { text: 'I retry it', line: 18, phase: 'when' },
    {
      text: 'I see entries',
      line: 19,
      phase: 'then',
      table: [
        ['id', 'amount'],
        ['B', '84'],
      ],
    },
    { text: 'it balances', line: 22, phase: 'then' },
  ])
})

test('a parse error in the second fence uses its file line and invalidates the document', () => {
  const source = contract + '\n\n```gherkin\nScenario: Missing feature\n  Then it works\n```'
  expect(() => compileGherkin(source, mdx)).toThrow('guide.mdx:8:')
})

test.each(['', '``', '~~~', '    ```', '\t```'])('missing or invalid closing fence %j points at the opening line', (closing) => {
  const source = '# Guide\n\n' + contract.slice(0, -3) + closing
  expect(() => compileGherkin(source, mdx)).toThrow('guide.mdx:3: unclosed Gherkin fence')
})

test('an empty feature or an empty scenario fails even alongside valid cases', () => {
  expect(() => compileGherkin('Feature: Empty', feature)).toThrow('orders.feature:1: no Gherkin scenarios')
  expect(() => compileGherkin(contract + '\n```gherkin\nFeature: Empty\n```', mdx)).toThrow('guide.mdx:7: no Gherkin scenarios')
  expect(() => compileGherkin('Feature: Orders\nScenario: Read\n  Then it works\nScenario: Empty', feature)).toThrow('orders.feature:4: empty scenario')
})

test.each(['', '  Scenario: Read\n    Then I see the order\n'])('missing Examples rows point to the table, with preceding scenario %j', (sibling) => {
  const source = 'Feature: Orders\n' + sibling + '  Scenario Outline: Read <id>\n    Then I see <id>\n    Examples:\n      | id |'
  const line = sibling ? 6 : 4
  expect(() => compileGherkin(source, feature)).toThrow('orders.feature:' + line + ': empty Examples table')
})

test.each([
  ['Feature: Orders\n  Scenario Outline: Read <id>\n    Then I see <id>', 2],
  ['Feature: Orders\n  Scenario Template: Read <id>\n    Then I see <id>', 2],
  ['# language: fr\nFonctionnalité: Factures\n  Plan du scénario: prix <prix>\n    Alors je vois <prix>', 3],
] as const)('an outline with no Examples cannot compile as a literal case (%s)', (source, line) => {
  expect(() => compileGherkin(source, feature)).toThrow('orders.feature:' + line + ': Scenario Outline requires Examples')
})

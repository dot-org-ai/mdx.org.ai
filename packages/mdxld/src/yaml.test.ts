import { describe, expect, it } from 'vitest'
import { parse, parseYaml, stringify } from './index.js'

const feature = `$context: https://schema.org.ai
$type: Feature
$id: https://example.com/specs/launch-announcement
feature: Readers see the right launch date on each site
vocabulary: [pages@1]
scenarios:
  - scenario: Read the launch announcement on the <surface> site
    given: I am on the <surface> site
    when: I read post "launch"
    then:
      - 'the response contains "Title: <title>"'
      - the MCP tool returns the same post and title
    examples:
      - surface: preview
        title: Doors open Friday
        other: Doors open Monday
      - surface: production
        title: Doors open Monday
        other: Doors open Friday
  - scenario: Publish and withdraw
    steps:
      - "Given status: draft"
      - When I publish
      - Then it is visible
      - When I withdraw
      - Then it is hidden
  - scenario: Read quickly
    then:
      - use: performance/responds-within@1
        with:
          milliseconds: 100
`

describe('structured YAML', () => {
  it('reads the same data from a standalone mapping and MDXLD frontmatter', () => {
    const data = parseYaml(feature)
    expect(data).toEqual(parse(`---\n${feature}---\n# Launch`, { mode: 'flat' }).data)
    expect(data.scenarios).toMatchObject([
      {
        then: ['the response contains "Title: <title>"', 'the MCP tool returns the same post and title'],
        examples: [
          { surface: 'preview', title: 'Doors open Friday', other: 'Doors open Monday' },
          { surface: 'production', title: 'Doors open Monday', other: 'Doors open Friday' },
        ],
      },
      { steps: ['Given status: draft', 'When I publish', 'Then it is visible', 'When I withdraw', 'Then it is hidden'] },
      { then: [{ use: 'performance/responds-within@1', with: { milliseconds: 100 } }] },
    ])
  })

  it.each(['expanded', 'flat'] as const)('round-trips nested examples and the entire MDX body in %s mode', (mode) => {
    const body = '\n# Launch\n\n---\n\n<VerificationStatus />\n'
    const doc = parse(`---\n${feature}---\n${body}`, { mode })
    expect(doc.content).toBe(body)
    expect(parse(stringify(doc, { mode }), { mode })).toEqual(doc)
  })

  it('preserves scalar types, shared lists, and trailing newlines in block scalars', () => {
    const values = ['001', 'false', 'null', 'a, b', "It's #1: yes"]
    const doc = { data: { values, copy: values, details: 'Read it.\n---\nRetain it.\n\n' }, content: '' }
    expect(parse(stringify(doc))).toEqual(doc)
    expect(parse('---\r\ndetails: |\r\n  Read it.\r\n---\r\nTitle')).toEqual({ data: { details: 'Read it.\n' }, content: 'Title' })
  })

  it('keeps an empty mapping distinct from a body containing thematic breaks', () => {
    expect(parse('---\n---\nText\n---\n')).toEqual({ data: {}, content: 'Text\n---\n' })
    expect(parseYaml('# nothing here')).toEqual({})
  })

  it.each([
    'then: one\nthen: two',
    'rows: [{ column: one, column: two }]',
    'title: [unfinished',
    'one: &a [item]\ntwo: *a',
    'key: !unknown value',
    'key: .inf',
    '- not a mapping',
    'null',
  ])('rejects invalid or unsupported mapping %s', (input) => {
    expect(() => parseYaml(input)).toThrow()
    expect(() => parse(`---\n${input}\n---\n# Title`)).toThrow()
  })

  it('rejects multiple standalone YAML documents', () => {
    expect(() => parseYaml('a: one\n---\na: two')).toThrow()
  })

  it('retains legacy unquoted prose only for generated class and company frontmatter', () => {
    const description = 'description: Web page type: About page.'
    expect(parse(`---\n$type: Class\n${description}\n---\n`).data.description).toBe('Web page type: About page.')
    expect(parse('---\n$type: Class\ndescription: [[Guide]] is a page.\n---\n').data.description).toBe('[[Guide]] is a page.')
    expect(parse('---\n$type: YCCompany\nstatus: Active (NASDAQ: ABNB)\n---\n').data.status).toBe('Active (NASDAQ: ABNB)')
    expect(() => parseYaml(`$type: Class\n${description}`)).toThrow()
    expect(() => parse(`---\n$type: Feature\n${description}\n---\n`)).toThrow()
    expect(() => parse(`---\n$type: Class\n${description}\nname: a\nname: b\n---\n`)).toThrow()
  })
})

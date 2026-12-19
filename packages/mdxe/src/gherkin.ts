/**
 * Compile embedded contracts as data. The consumer supplies the vocabulary and
 * decides what (if anything) to execute. No MDX, imports or step code are evaluated.
 */
import { dialects, generateMessages } from '@cucumber/gherkin'
import { IdGenerator, SourceMediaType, type GherkinDocument, type Pickle, type RuleChild } from '@cucumber/messages'
import { fromMarkdown } from 'mdast-util-from-markdown'
import { frontmatterFromMarkdown } from 'mdast-util-frontmatter'
import { frontmatter } from 'micromark-extension-frontmatter'

export interface GherkinStep {
  text: string
  phase: 'given' | 'when' | 'then' | 'unknown'
  line: number
  table?: string[][]
  docString?: string
  mediaType?: string
}

export interface GherkinCase {
  name: string
  line: number
  scenarioLine: number
  exampleLine?: number
  tags: string[]
  steps: GherkinStep[]
}

export interface GherkinCompilation {
  uri: string
  documents: { ast: GherkinDocument; pickles: Pickle[] }[]
  cases: GherkinCase[]
}

const phases = { Context: 'given', Action: 'when', Outcome: 'then', Unknown: 'unknown' } as const
const plain = SourceMediaType.TEXT_X_CUCUMBER_GHERKIN_PLAIN
const markdown = SourceMediaType.TEXT_X_CUCUMBER_GHERKIN_MARKDOWN

/** @internal Shared Markdown boundary for frontmatter and top-level fences. */
export function contractMarkdown(source: string): ReturnType<typeof fromMarkdown> {
  return fromMarkdown(source, { extensions: [frontmatter(['yaml'])], mdastExtensions: [frontmatterFromMarkdown(['yaml'])] })
}

function blocks(source: string, uri: string) {
  if (/\.feature\.md$/i.test(uri)) return [{ source, media: markdown, line: 1 }]
  if (/\.feature$/i.test(uri)) return [{ source, media: plain, line: 1 }]

  // Only top-level fences count. A quoted example, a longer fence around
  // sample Markdown, a YAML literal or a JS test is not a contract.
  const root = contractMarkdown(source)
  const lines = source.split(/\r\n?|\n/)
  return root.children.flatMap((node) => {
    if (node.type !== 'code' || node.lang?.toLowerCase() !== 'gherkin' || !node.position) return []
    const { start, end } = node.position
    const marker = lines[start.line - 1]?.trimStart().match(/^(\x60+|~+)/)?.[1]
    const closing = lines[end.line - 1]?.match(/^ {0,3}(\x60+|~+)[ \t]*$/)?.[1] ?? ''
    if (!marker || end.line === start.line || !closing.startsWith(marker) || closing.split('').some((c) => c !== marker[0])) {
      throw new Error(uri + ':' + start.line + ': unclosed Gherkin fence')
    }
    // Preserve original Markdown line numbers even inside outline tables,
    // background steps, tags, and errors reported by the upstream parser.
    return [{ source: '\n'.repeat(start.line) + node.value, media: plain, line: start.line + 1 }]
  })
}

function toCases(uri: string, ast: GherkinDocument, pickles: Pickle[]): GherkinCase[] {
  const locations = new Map<string, number>()
  const language = ast.feature?.language ?? 'en'
  const outlines = dialects[language as keyof typeof dialects]?.scenarioOutline
  function index(block: RuleChild) {
    for (const step of block.background?.steps ?? block.scenario?.steps ?? []) locations.set(step.id, step.location.line)
    if (!block.scenario) return
    const scenario = block.scenario
    locations.set(scenario.id, scenario.location.line)
    if (!scenario.steps.length) throw new Error(uri + ':' + scenario.location.line + ': empty scenario')
    if (!scenario.examples.length && outlines?.some((keyword) => keyword === scenario.keyword)) {
      throw new Error(uri + ':' + scenario.location.line + ': Scenario Outline requires Examples')
    }
    for (const example of scenario.examples) {
      if (!example.tableBody.length) throw new Error(uri + ':' + example.location.line + ': empty Examples table')
    }
  }
  for (const child of ast.feature?.children ?? []) {
    if (child.rule) child.rule.children.forEach(index)
    else index(child)
  }
  function lineOf(id?: string) {
    const line = id && locations.get(id)
    if (!line) throw new Error(uri + ': missing Gherkin source location')
    return line
  }
  return pickles.map((pickle) => {
    const scenarioLine = lineOf(pickle.astNodeIds[0])
    const line = pickle.location?.line ?? scenarioLine
    return {
      name: pickle.name,
      line,
      scenarioLine,
      ...(pickle.astNodeIds.length > 1 && { exampleLine: line }),
      tags: pickle.tags.map((tag) => tag.name),
      steps: pickle.steps.map((step) => {
        const { dataTable, docString } = step.argument ?? {}
        return {
          text: step.text,
          line: lineOf(step.astNodeIds[0]),
          phase: phases[step.type ?? 'Unknown'],
          ...(dataTable && { table: dataTable.rows.map((row) => row.cells.map((cell) => cell.value)) }),
          ...(docString && { docString: docString.content, mediaType: docString.mediaType }),
        }
      }),
    }
  })
}

export function compileGherkin(source: string, { uri }: { uri: string }): GherkinCompilation {
  const newId = IdGenerator.incrementing()
  const result: GherkinCompilation = { uri, documents: [], cases: [] }
  for (const input of blocks(source, uri)) {
    const messages = generateMessages(input.source, uri, input.media, { newId, includeGherkinDocument: true, includePickles: true })
    const pickles: Pickle[] = []
    let ast: GherkinDocument | undefined
    for (const { gherkinDocument, pickle, parseError } of messages) {
      if (parseError) throw new Error(uri + ':' + (parseError.source.location?.line ?? input.line) + ': ' + parseError.message)
      if (gherkinDocument) ast = gherkinDocument
      if (pickle) pickles.push(pickle)
    }
    if (!ast?.feature) throw new Error(uri + ':' + input.line + ': no Gherkin scenarios')
    result.cases.push(...toCases(uri, ast, pickles))
    if (!pickles.length) throw new Error(uri + ':' + input.line + ': no Gherkin scenarios')
    result.documents.push({ ast, pickles })
  }
  if (!result.documents.length) throw new Error(uri + ': no top-level Gherkin fences')
  return result
}

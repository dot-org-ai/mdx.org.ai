/** Read one compact feature without evaluating the document or trusting its verdict. */
import * as mdxld from 'mdxld'
import { compileGherkin, contractMarkdown, type GherkinCompilation } from './gherkin.js'

/** The caller supplies the trusted, data-only digital-specs/feature adapter. */
export interface SpecCompiler<Feature, Assertions, Predicates = never> {
  fromDocument(document: unknown): Feature
  toGherkin(feature: unknown, options?: { assertions?: Assertions; predicates?: Predicates }): string
}

export interface SpecOptions<Feature, Assertions, Predicates = never> {
  uri: string
  compiler: SpecCompiler<Feature, Assertions, Predicates>
  assertions?: Assertions
  predicates?: Predicates
}

export interface SpecCompilation<Feature> extends GherkinCompilation {
  sourceUri: string
  feature: Feature
  /** For structured sources, this is the file to which case line numbers refer. */
  gherkin: string
}

// A rounded predicate argument would silently change the expectation sent to the compiler.
function checkIntegers(value: unknown, path = '$'): void {
  if (typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value)) {
    throw new RangeError(`Unsafe integer at ${path}. Quote large identifiers and use a string input.`)
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) checkIntegers(child, `${path}.${key}`)
  }
}

export function readMapping(source: string, uri: string): mdxld.MDXLDData {
  if (typeof mdxld.parseYaml !== 'function') throw new Error('Update mdxld to a version with parseYaml')
  try {
    // Reject JSON extensions. The YAML pass rejects duplicate keys that JSON.parse would overwrite.
    if (/\.json$/i.test(uri)) JSON.parse(source)
    const data = mdxld.parseYaml(source)
    checkIntegers(data)
    return data
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(uri + ': ' + message, { cause: error })
  }
}

function structured(source: string, uri: string) {
  if (/\.(?:ya?ml|json)$/i.test(uri)) return readMapping(source, uri)
  if (/\.feature(?:\.md)?$/i.test(uri)) return
  if (!/\.(?:mdx?|mdxld)$/i.test(uri)) throw new Error('Expected a YAML, JSON, Markdown, MDXLD or Gherkin file')

  const { children } = contractMarkdown(source)
  const header = children[0]
  if (header?.type !== 'yaml') {
    if (/^\uFEFF?---[ \t]*(?:\r?\n|$)/.test(source)) throw new Error('Unclosed or invalid frontmatter')
    return
  }
  // mdast strips the last line break. Restore it to preserve YAML block chomping.
  const data = readMapping(header.value + '\n', uri)
  // Ordinary Markdown can still carry a Gherkin contract alongside unrelated metadata.
  const declaresFeature = data.$type === 'Feature' || (Array.isArray(data.$type) && data.$type.includes('Feature'))
  if (!declaresFeature && !Object.hasOwn(data, 'scenarios') && !(Object.hasOwn(data, 'feature') && Object.hasOwn(data, 'vocabulary'))) return
  if (data.$type !== 'Feature') throw new Error('Feature frontmatter requires $type: Feature')
  if (children.some((node) => node.type === 'code' && node.lang?.toLowerCase() === 'gherkin')) {
    throw new Error('Ambiguous contract: found Feature frontmatter and a Gherkin fence')
  }
  return data
}

/**
 * Compile a single Feature into the same host input as mdxe/gherkin.
 * The host still binds a vocabulary and decides which requirements are approved.
 */
export function compileSpec<Feature, Assertions = never, Predicates = never>(
  source: string,
  { uri, compiler, assertions, predicates }: SpecOptions<Feature, Assertions, Predicates>
): SpecCompilation<Feature> {
  try {
    if (source.includes('\0')) throw new Error('Unexpected NUL in spec source')
    const data = structured(source, uri)
    if (data) {
      // Only the host compiler knows the schema. It validates the entire mapping before we expose it as Feature.
      const gherkin = compiler.toGherkin(data, { assertions, predicates })
      const compiled = compileGherkin(gherkin, { uri: uri + '.generated.feature' })
      return { ...compiled, sourceUri: uri, feature: data as Feature, gherkin }
    }
    const compiled = compileGherkin(source, { uri })
    if (compiled.documents.length !== 1) throw new Error('Expected one Feature. Use mdxe gherkin for multiple fences.')
    const feature = compiler.fromDocument(compiled.documents[0]!.ast)
    const gherkin = compiler.toGherkin(feature, { assertions, predicates })
    return { ...compiled, sourceUri: uri, feature, gherkin }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (message.startsWith(uri + ':')) throw error
    throw new Error(uri + ': ' + message, { cause: error })
  }
}

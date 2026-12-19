import { isMap, parseDocument, YAMLParseError } from 'yaml'
import type { MDXLDDocument, MDXLDData, ParseOptions } from './types.js'

// Keep the final YAML line break. A literal or folded scalar may consume it.
const YAML_FRONTMATTER_REGEX = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)(?<=\n)---[ \t]*(?:\r?\n|$)/

/** Read one YAML 1.2 mapping as data, keeping $id, $type and $context in place. */
export function parseYaml(yaml: string): MDXLDData {
  const document = parseDocument(yaml, { schema: 'core', stringKeys: true, resolveKnownTags: false })
  const problem = document.errors[0] ?? document.warnings[0]
  if (problem) throw problem
  if (document.contents === null) return {}
  if (!isMap(document.contents)) throw new TypeError('Expected a YAML mapping')

  return document.toJS({
    maxAliasCount: 0,
    reviver(_key, value) {
      if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('Expected a finite YAML number')
      return value
    },
  })
}

function parseFrontmatter(yaml: string): MDXLDData {
  try {
    return parseYaml(yaml)
  } catch (error) {
    // Older generated class and company pages left prose such as
    // "description: Web page type: About page." unquoted. Repair only that
    // single top-level scalar and reparse strictly. Specs never opt into this.
    if (!(error instanceof YAMLParseError) || !error.linePos) throw error
    if (error.code !== 'BLOCK_AS_IMPLICIT_KEY' && error.code !== 'UNEXPECTED_TOKEN') throw error
    const lines = yaml.split(/\r?\n/)
    const index = error.linePos[0].line - 1
    const match = lines[index]?.match(/^(description|status): ((?:\[\[|[A-Za-z0-9].*?: ).*)$/)
    if (!match) throw error
    lines[index] = match[1] + ': ' + JSON.stringify(match[2])
    const data = parseYaml(lines.join('\n'))
    if (data.$type !== 'Class' && data.$type !== 'YCCompany') throw error
    return data
  }
}

/**
 * Extract LD properties from data object
 */
function extractLDProperties(data: MDXLDData): {
  id?: string
  type?: string | string[]
  context?: string | string[] | Record<string, unknown>
  rest: MDXLDData
} {
  const { $id, $type, $context, ...rest } = data
  return {
    id: $id,
    type: $type,
    context: $context,
    rest: rest as MDXLDData,
  }
}

/**
 * Parse MDXLD content into a document
 *
 * @param content - Raw MDXLD string content
 * @param options - Parse options
 * @returns Parsed MDXLD document
 *
 * @example
 * ```ts
 * const doc = parse(`---
 * $id: https://example.com/doc
 * $type: Article
 * title: Hello World
 * ---
 *
 * # Hello World
 * `)
 *
 * // Expanded mode (default):
 * // { id: 'https://example.com/doc', type: 'Article', data: { title: 'Hello World' }, content: '# Hello World\n' }
 *
 * // Flat mode:
 * // { data: { $id: 'https://example.com/doc', $type: 'Article', title: 'Hello World' }, content: '# Hello World\n' }
 * ```
 */
export function parse(content: string, options: ParseOptions = {}): MDXLDDocument {
  const { mode = 'expanded' } = options

  const match = content.match(YAML_FRONTMATTER_REGEX)
  let data: MDXLDData = {}
  let mdxContent = content

  if (match) {
    const yamlContent = match[1] || ''
    data = parseFrontmatter(yamlContent)
    mdxContent = content.slice(match[0].length)
  }

  if (mode === 'flat') {
    return {
      data,
      content: mdxContent,
    }
  }

  // Expanded mode - extract $id, $type, $context to root level
  const { id, type, context, rest } = extractLDProperties(data)

  return {
    ...(id !== undefined && { id }),
    ...(type !== undefined && { type }),
    ...(context !== undefined && { context }),
    data: rest,
    content: mdxContent,
  }
}

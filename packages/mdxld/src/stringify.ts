import { Document, isScalar, visit } from 'yaml'
import type { MDXLDDocument, MDXLDData, StringifyOptions } from './types.js'

/** Keep short scalar lists compact and nested mappings in block style. */
function dataToYaml(data: MDXLDData): string {
  if (!Object.keys(data).length) return ''
  const document = new Document(data, { aliasDuplicateObjects: false })
  visit(document, {
    Seq(_key, sequence) {
      if (sequence.items.length > 5 || !sequence.items.every(isScalar)) return
      const text = sequence.items.map((item) => String(item.value)).join(', ')
      if (text.length <= 72 && !text.includes('\n')) sequence.flow = true
    },
  })
  return document.toString({ singleQuote: true, flowCollectionPadding: false, lineWidth: 0 })
}

/**
 * Merge LD properties into data object for flat mode output
 */
function mergeLDProperties(doc: MDXLDDocument): MDXLDData {
  const result: MDXLDData = {}

  if (doc.id !== undefined) {
    result.$id = doc.id
  }
  if (doc.type !== undefined) {
    result.$type = doc.type
  }
  if (doc.context !== undefined) {
    result.$context = doc.context
  }

  return { ...result, ...doc.data }
}

/**
 * Stringify an MDXLD document back to string
 *
 * @param doc - MDXLD document to stringify
 * @param options - Stringify options
 * @returns String representation with YAML frontmatter and MDX content
 *
 * @example
 * ```ts
 * const content = stringify({
 *   id: 'https://example.com/doc',
 *   type: 'Article',
 *   data: { title: 'Hello World' },
 *   content: '\n# Hello World\n'
 * })
 *
 * // Output:
 * // ---
 * // $id: https://example.com/doc
 * // $type: Article
 * // title: Hello World
 * // ---
 * //
 * // # Hello World
 * ```
 */
export function stringify(doc: MDXLDDocument, options: StringifyOptions = {}): string {
  const { mode = 'expanded' } = options

  let data: MDXLDData

  if (mode === 'flat') {
    // In flat mode, just use the data as-is
    data = doc.data
  } else {
    // In expanded mode, merge root LD properties back into data with $ prefix
    data = mergeLDProperties(doc)
  }

  const yaml = dataToYaml(data)
  return yaml ? `---\n${yaml}---\n${doc.content}` : doc.content
}

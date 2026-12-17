import { readFileSync, statSync } from 'node:fs'
import { notFoundError, usageError, type OutputCtx } from '@mdxe/cli-core'
import { compileGherkin } from '../gherkin.js'

/** Read a single document as data. No MDX evaluation, module loading from the input, or step execution. */
export function runGherkin(uri: string, ctx: OutputCtx): void {
  const file = statSync(uri, { throwIfNoEntry: false })
  if (!file) throw notFoundError(`File not found: ${uri}`)
  if (!file.isFile() || !/\.(?:mdx|md|mdxld|feature)$/i.test(uri)) {
    throw usageError(`Expected a .mdx, .md, .mdxld, .feature or .feature.md file: ${uri}`)
  }
  const source = readFileSync(uri, 'utf8')
  let result: ReturnType<typeof compileGherkin>
  try {
    result = compileGherkin(source, { uri })
  } catch (error) {
    throw usageError(error instanceof Error ? error.message : String(error))
  }

  if (ctx.mode === 'json') {
    process.stdout.write(JSON.stringify(result) + '\n')
    return
  }
  const count = result.cases.length
  const lines = [`Gherkin compiled only (${count} ${count === 1 ? 'case' : 'cases'}). No steps ran.`]
  for (const scenario of result.cases) lines.push(`${uri}:${scenario.line}\t${scenario.name}`)
  process.stdout.write(lines.join('\n') + '\n')
}

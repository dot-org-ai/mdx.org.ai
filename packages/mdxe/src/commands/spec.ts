import { readFileSync, statSync } from 'node:fs'
import { notFoundError, usageError, type OutputCtx } from '@mdxe/cli-core'
import { compileSpec, readMapping, type SpecCompiler } from '../spec.js'

// Resolve the optional peer from the installed CLI, never from the input filename or a use reference.
const peer = 'digital-specs/feature'
async function installedCompiler(): Promise<SpecCompiler<object, unknown, unknown>> {
  try {
    const { toGherkin, fromDocument } = await import(peer)
    if (typeof toGherkin === 'function' && typeof fromDocument === 'function') return { toGherkin, fromDocument }
  } catch (error) {
    if (!['ERR_MODULE_NOT_FOUND', 'ERR_PACKAGE_PATH_NOT_EXPORTED'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error
  }
  throw usageError('mdxe spec requires the digital-specs/feature peer', 'Install or link the digital-specs workspace package alongside mdxe')
}

function read(uri: string) {
  const file = statSync(uri, { throwIfNoEntry: false })
  if (!file) throw notFoundError('File not found: ' + uri)
  if (!file.isFile()) throw usageError('Expected a file: ' + uri)
  return readFileSync(uri, 'utf8')
}

function registry(path?: string) {
  if (!path) return
  if (!/\.(?:ya?ml|json)$/i.test(path)) throw usageError('Expected a YAML or JSON registry: ' + path)
  const source = read(path)
  try {
    return readMapping(source, path)
  } catch (error) {
    throw usageError(error instanceof Error ? error.message : String(error))
  }
}

interface SpecFiles {
  assertions?: string
  predicates?: string
  expand?: boolean
}

export async function runSpec(uri: string, ctx: OutputCtx, files: SpecFiles = {}) {
  if (!/\.(?:mdx?|mdxld|feature|ya?ml|json)$/i.test(uri)) throw usageError('Unsupported spec file: ' + uri)
  const source = read(uri)
  const assertions = registry(files.assertions)
  const predicates = registry(files.predicates)
  const compiler = await installedCompiler()
  try {
    const result = compileSpec(source, { uri, compiler, assertions, predicates })
    if (ctx.mode === 'json') {
      const formatted = files.expand
        ? { ...result.feature, ...compiler.fromDocument(result.documents[0]!.ast) }
        : result.feature
      process.stdout.write(JSON.stringify(formatted) + '\n')
      return
    }
    if (files.expand) {
      process.stdout.write(result.gherkin)
      return
    }
    const count = result.cases.length
    const summary = 'Spec compiled only (' + count + (count === 1 ? ' case' : ' cases') + '). No steps ran.'
    process.stdout.write([summary, ...result.cases.map(scenario => '  ' + scenario.name)].join('\n') + '\n')
  } catch (error) {
    throw usageError(error instanceof Error ? error.message : String(error))
  }
}

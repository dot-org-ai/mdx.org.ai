import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, vi } from 'vitest'
import { runNotebook } from '../src/commands/notebook.js'

type Handler = (req: { method: string; url: string }, res: object) => Promise<void>
const http = vi.hoisted(() => ({ createServer: vi.fn((_handler: Handler) => ({ listen: vi.fn() })) }))
vi.mock('node:http', () => http)

test('the notebook responds to an empty directory and renders the first document when present', async () => {
  const path = mkdtempSync(join(tmpdir(), 'mdxe-notebook-'))
  const options = { path, port: 0, host: 'localhost', open: false, verbose: false }
  async function home() {
    const response = { setHeader: vi.fn(), writeHead: vi.fn(), end: vi.fn() }
    await runNotebook(options)
    const [serve] = http.createServer.mock.lastCall!
    await serve({ method: 'GET', url: '/' }, response)
    return response
  }
  try {
    const empty = await home()
    expect(empty.writeHead).toHaveBeenCalledWith(404, expect.any(Object))
    expect(empty.end).toHaveBeenCalledWith('No MDX documents found')
    writeFileSync(join(path, 'index.mdx'), '# Notebook\n')
    const ready = await home()
    expect(ready.end).toHaveBeenCalledWith(expect.stringContaining('<title>'))
  } finally {
    rmSync(path, { recursive: true, force: true })
  }
})

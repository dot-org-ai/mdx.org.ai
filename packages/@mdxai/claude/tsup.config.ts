import { defineConfig } from 'tsup'

const library = {
  index: 'src/index.ts',
  tools: 'src/tools.ts',
  server: 'src/server.ts',
  types: 'src/types.ts',
}
const cli = { cli: 'src/cli.ts' }

export default defineConfig([
  {
    entry: library,
    format: ['esm', 'cjs'],
    // One declaration build owns dist/*.d.ts. A parallel clean can otherwise
    // remove cli.d.ts before mdxai resolves @mdxai/claude/cli.
    dts: { entry: { ...library, ...cli } },
    clean: true,
    sourcemap: true,
    external: ['mdxdb', 'mdxe', 'mdxld', '@anthropic-ai/claude-agent-sdk', '@anthropic-ai/sdk', 'zod'],
  },
  // CLI build
  {
    entry: cli,
    format: ['esm'],
    sourcemap: true,
    banner: {
      js: '#!/usr/bin/env node',
    },
    external: ['mdxdb', 'mdxe', 'mdxld', '@mdxdb/fs', '@anthropic-ai/claude-agent-sdk'],
  },
])

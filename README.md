# mdx.org.ai

Bring prose, structured data and executable examples together in one portable document.

The [launch announcement](packages/mdxe/examples/launch.mdx) says Friday in preview and Monday in production. Its frontmatter describes both cases. Follow the [compiler setup](packages/mdxe/README.md#compile-a-digital-specs-feature) to inspect them with `mdxe spec`. Compilation leaves the steps for a host to run explicitly.

[Roadmap](ROADMAP.md) · [Orchestrator brief](DEV.md) · [Quick start](#quick-start)

## Why MDX?

- **Structured Data** - YAML-LD frontmatter with JSON-LD semantics (`$id`, `$type`, `$context`)
- **Unstructured Content** - Markdown for human-readable documentation
- **Executable Code** - TypeScript/JavaScript for logic and AI functions
- **UI Components** - JSX/HTML for rich interactive experiences

## Why Linked Data?

- **URL-based Identity** - Every document has a unique `$id` URL
- **Type System** - Schema.org and custom types via `$type`
- **Graph Relationships** - Connect documents via typed references
- **Semantic Interoperability** - Standard vocabulary via `$context`

## Package Architecture

### Core Packages

| Package   | Description                                                          |
| --------- | -------------------------------------------------------------------- |
| **mdxld** | Parse, stringify, validate, and compile MDXLD documents              |
| **mdxdb** | Database abstraction with graph relationships and vector search      |
| **mdxe**  | Execute MDX in different environments and protocols                  |
| **mdxui** | Render MDX to different output formats through external npm packages |
| **mdxai** | AI integrations for generation, enrichment, and agents               |

### @mdxui - Rendering & Output Formats

**"How does a component render to X format?"**

This workspace consumes `@mdxui` packages from npm. The [ownership check](test/repo/mdxui-home.test.ts) keeps renderer sources external. The [roadmap](ROADMAP.md) proposes evaluating shared data types and validators separately. The former `@mdxui/markdown` entry is now the `md` format of `@mdxui/text`.

| Package (npm)       | Used here for                                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| **@mdxui/text**     | `@mdxui/text/md` renders a parsed document to markdown — `@mdxe/hono` `md` format, `@mdxe/workers` `.md` assets |
| **@mdxui/fumadocs** | Hono JSX docs layouts re-exported by `@mdxe/hono/jsx`                                                           |

> **Note:** Terminal output is the bytes **@mdxui/text** emits; **@mdxe/ink** is a viewer over the **@mdxe/tui** seam that displays those bytes and handles input — it never renders MDX itself and never attaches to a pipe.

### @mdxe - Execution Environments & Protocols

**"Where and how does MDX execute?"**

Defines runtimes, servers, and communication protocols. See the [Ecosystem Integration Guide](./packages/mdxe/ECOSYSTEM.md) for detailed integration patterns with other packages.

| Package           | Purpose                                         | Runtimes                   |
| ----------------- | ----------------------------------------------- | -------------------------- |
| **@mdxe/workers** | Cloudflare Workers (local dev via Miniflare)    | Workers                    |
| **@mdxe/hono**    | HTTP middleware                                 | Workers                    |
| **@mdxe/ink**     | Terminal viewer (Ink 7) over the @mdxe/tui seam | Node, Bun                  |
| **@mdxe/mcp**     | Model Context Protocol                          | stdio: Node/Bun, http: all |
| **@mdxe/vitest**  | Test runner                                     | Node, Bun                  |
| **@mdxe/isolate** | V8 isolate compilation                          | Workers                    |

### @mdxdb - Database Adapters

**"Where is MDX content stored?"**

| Package               | Backend               | Features                                                        |
| --------------------- | --------------------- | --------------------------------------------------------------- |
| **@mdxdb/fs**         | Filesystem            | File-based, git-friendly                                        |
| **@mdxdb/sqlite**     | Durable Object SQLite | Graph database (\_data / \_rels) inside a Durable Object        |
| **@mdxdb/do**         | Durable Objects       | Parent/child hierarchy, hibernatable WebSockets, parquet export |
| **@mdxdb/vectorize**  | Cloudflare Vectorize  | Vector search                                                   |
| **@mdxdb/parquet**    | Parquet               | Pure JS read/write for Workers and Snippets                     |
| **@mdxdb/clickhouse** | ClickHouse            | Analytics, time-series                                          |
| **@mdxdb/api**        | HTTP API              | Remote database client                                          |
| **@mdxdb/rpc**        | rpc.do                | capnweb RPC client                                              |
| **@mdxdb/server**     | Hono                  | HTTP API server                                                 |
| **@mdxdb/github**     | GitHub                | Octokit-backed document store                                   |
| **@mdxdb/fumadocs**   | Fumadocs              | Content source adapter                                          |
| **@mdxdb/sources**    | Multiple              | Unified source interface                                        |

> **Cloudflare-native only.** The former `@mdxdb/postgres`, `@mdxdb/mongo`, `@mdxdb/git`, `@mdxdb/payload`, `@mdxdb/desktop`, `@mdxdb/mobile` and `@mdxdb/studio` packages were removed (mdx-8je.7) and are deprecated on npm. History stays in git.

### @mdxld - Parsing & Transformation

**"How is MDXLD processed?"**

| Package             | Purpose                        |
| ------------------- | ------------------------------ |
| **@mdxld/ast**      | AST manipulation and traversal |
| **@mdxld/compile**  | MDX to JavaScript compilation  |
| **@mdxld/evaluate** | Runtime evaluation             |
| **@mdxld/validate** | Schema validation              |
| **@mdxld/jsonld**   | JSON-LD ↔ MDXLD conversion     |

### @mdxai - AI Integrations

**"How does AI interact with MDX?"**

| Package           | Integration              |
| ----------------- | ------------------------ |
| **@mdxai/claude** | Claude AI with MCP tools |
| **@mdxai/mastra** | Mastra agent framework   |
| **@mdxai/vapi**   | Vapi voice AI            |

## @mdxe Packages

Detailed taxonomy of all `@mdxe` scoped packages for execution environments and protocols.

mdx.org.ai is **Cloudflare-native only**. Arbitrary code executes through Dynamic Worker Loaders (workerd) everywhere: in production via the `worker_loaders` binding, locally via a Miniflare host worker. The Node and Bun CLIs are thin shells that boot workerd; there is no Node or Bun evaluation runtime. The former `@mdxe/node`, `@mdxe/bun`, `@mdxe/next`, `@mdxe/honox`, `@mdxe/electron`, `@mdxe/expo`, `@mdxe/remotion`, `@mdxe/slidev`, `@mdxe/vercel`, `@mdxe/github` and `@mdxe/payload` packages were removed (mdx-8je.7) and are deprecated on npm; `test/repo/package-allowlist.test.ts` is the allowlist that keeps them from coming back.

### Core Runtimes

| Package                 | Description                             | Status      |
| ----------------------- | --------------------------------------- | ----------- |
| **@mdxe/workers**       | Cloudflare Workers runtime (production) | Recommended |
| **@mdxe/workers/local** | Local development via Miniflare         | Development |
| **@mdxe/isolate**       | Compile MDX to isolated Worker modules  | Stable      |

> **Recommendation:** Use `@mdxe/workers` for production and `@mdxe/workers/local` (Miniflare) for local development. This provides the most consistent environment between development and production.

### Framework Integrations

| Package            | Description                                                                   | Quick Start                                     |
| ------------------ | ----------------------------------------------------------------------------- | ----------------------------------------------- |
| **@mdxe/hono**     | Hono HTTP servers and middleware                                              | [Hono Guide](./packages/@mdxe/hono/README.md)   |
| **@mdxe/fumadocs** | Docs site generation, deployed to Workers via OpenNext                        | `mdxe deploy` on a `$type: Docs` project        |
| **@mdxe/cli-core** | Leaf shared by mdxe and @mdxe/hono (output context, caller detection, errors) | [cli-core](./packages/@mdxe/cli-core/README.md) |

### Protocols

| Package       | Description                         | Use Case                     |
| ------------- | ----------------------------------- | ---------------------------- |
| **@mdxe/mcp** | Model Context Protocol for AI tools | Claude Code, AI integrations |

> RPC is not an `@mdxe` package and `mdxe` re-exports no RPC types. Use [rpc.do](https://www.npmjs.com/package/rpc.do) directly (`RPC`, `RPCPromise`; capnweb transport via [@dotdo/capnweb](https://www.npmjs.com/package/@dotdo/capnweb)). The former `@mdxe/rpc` package was removed as a duplicate of capnweb RPC; `ai-functions@2.4` ships no `RPC` / `RPCPromise`.

### Deployment

| Package              | Description                                      | Target Platform                                          |
| -------------------- | ------------------------------------------------ | -------------------------------------------------------- |
| **@mdxe/cloudflare** | Cloudflare Workers and Pages deployment          | [Cloudflare](https://developers.cloudflare.com/workers/) |
| **@mdxe/do**         | .do platform deployment                          | [.do Platform](https://do.md)                            |
| **@mdxe/deploy**     | Unified deploy interface over .do and Cloudflare | -                                                        |

### Specialized

| Package              | Description                                                         | Use Case         |
| -------------------- | ------------------------------------------------------------------- | ---------------- |
| **@mdxe/vitest**     | Vitest integration for testing MDX                                  | Test runner      |
| **@mdxe/ink**        | Terminal viewer with Ink 7 (displays @mdxui/text bytes)             | CLI applications |
| **@mdxe/tui**        | Viewer seam: Viewer interface, input abstraction, conformance suite | Terminal viewers |
| **@mdxe/test-utils** | Shared fixtures, mocks and matchers                                 | Package tests    |

## Quick Start

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Run tests
pnpm test

# Development mode
pnpm dev
```

## Example: MDXLD Document

```mdx
---
$type: BlogPost
$id: https://example.com/posts/hello-world
$context: https://schema.org
title: Hello World
author:
  $type: Person
  name: Alice
---

# Hello World

This is an **MDXLD** document with structured frontmatter.

export const greeting = () => 'Hello!'

<Button onClick={greeting}>Click me</Button>
```

## Example: Rendering to Multiple Formats

The renderers are npm packages. `@mdxe/hono` negotiates them by extension or `Accept`, and `@mdxe/workers` emits them as static assets.

```typescript
import { parse } from 'mdxld'
import { render as toMarkdown } from '@mdxui/text/md' // the md register of npm @mdxui/text

const doc = parse(mdxContent)

const md = toMarkdown(doc) // frontmatter + clean markdown, JSX stripped
const json = JSON.stringify(doc) // the parsed document as JSON
// html: @mdxe/hono renderPage / @mdxe/workers generateHtmlPage (fumadocs-style layout)
// slack / email / React HTML: @mdxui/{slack,email,html} from npm, not used by this repo
```

## Example: Execution via Protocols

```typescript
import { createMCPServer } from '@mdxe/mcp'
import { RPC } from 'rpc.do'

// Expose MDX functions via MCP (for Claude, etc.)
const mcp = createMCPServer({
  tools: toolsDocs,
  resources: resourceDocs,
  transport: 'stdio', // or 'http'
})

// Call MDX functions over capnweb RPC (rpc.do, promise pipelining)
const rpc = RPC<typeof functions>('https://functions.example.com')
const result = await rpc.summarize({ text })
```

## License

MIT

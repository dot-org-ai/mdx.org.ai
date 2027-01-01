# mdxe

## 3.0.0

### Major Changes

- c54a7a7: Prune the non-Cloudflare runtime packages (mdx-8je.7). mdx.org.ai is Cloudflare-native only: arbitrary code executes through Dynamic Worker Loaders (workerd) in production and under Miniflare locally; the Node and Bun CLIs are thin shells that boot workerd, never evaluation runtimes.

  Removed from the workspace and deprecated on npm (history stays in git):
  - `@mdxe/node`, `@mdxe/bun` — Node / Bun evaluation. Use `@mdxe/workers` (`@mdxe/workers/local` for Miniflare).
  - `@mdxe/next`, `@mdxe/honox` — framework runtimes. Use `@mdxe/hono` on Workers; `@mdxe/fumadocs` builds docs sites and deploys them to Workers via OpenNext.
  - `@mdxe/electron`, `@mdxe/expo`, `@mdxdb/desktop`, `@mdxdb/mobile`, `@mdxdb/studio` — desktop / mobile shells and the Studio editor. The `apps/desktop` and `apps/mobile` app shells went with them.
  - `@mdxe/remotion`, `@mdxe/slidev` — video / slide runtimes. `@mdxui/video` and `@mdxui/slides` keep only the abstract types.
  - `@mdxe/vercel`, `@mdxe/github` — deploy providers for other hosts.
  - `@mdxe/payload`, `@mdxdb/payload` — Payload CMS runtime and adapter.
  - `@mdxdb/postgres`, `@mdxdb/mongo`, `@mdxdb/git` — storage adapters that cannot run in workerd (`@mdxdb/git` was a `?` in the issue; it needs `node:fs` and `isomorphic-git/http/node`). Use `@mdxdb/do`, `@mdxdb/sqlite`, `@mdxdb/vectorize` or `@mdxdb/clickhouse`.

  Breaking changes in the packages that remain:
  - **mdxe**: the `admin` command (Payload) and the `mdxe db studio` sub-command are gone; `mdxe deploy --platform` accepts only `do` and `cloudflare`; `DeployOptions.platform` is `'do' | 'cloudflare' | 'custom'`; `SourceTypeInfo.adapter` replaces `'postgres' | 'mongo'` with `'do'`. `@mdxe/deploy` is now a `workspace:*` dependency.
  - **@mdxe/deploy**: `Platform` is `'do' | 'cloudflare'`; `VercelOptions`, `GitHubOptions`, `deployToVercel`, `deployToGitHub` and the `serverless` / `edge` deploy targets are removed; `vercel.json` / `.vercel` no longer influence `detectPlatform`.
  - **@mdxe/cloudflare**: `SourceTypeInfo.adapter` replaces `'postgres' | 'mongo'` with `'do'`; `detectSourceType` recognises `@mdxdb/do`.
  - **@mdxai/claude**: the `mdxe_deploy` tool's `platform` enum is `do | cloudflare | custom`.

  `test/repo/package-allowlist.test.ts` is the allowlist for `packages/@mdxe` and `packages/@mdxdb`; a directory that is not on it fails `pnpm test:repo`.

### Minor Changes

- 761dbc5: Remove the `@mdxe/rpc` and `@mdxai/agentkit` packages (mdx-8je.6).

  Both were near-complete duplicates of primitives that already ship in the workspace:
  - `@mdxe/rpc` reimplemented `RPCServer` / `RPCClient` over fetch while advertising capnweb. Use `rpc.do` directly (`RPC`, `RPCPromise`; capnweb transport via `@dotdo/capnweb`). `mdxe` re-exports no RPC types: the `export type { RPC, RPCPromise } from 'ai-functions'` it briefly carried did not compile (`ai-functions@2.4` ships neither symbol) and is removed. `mdxe` never re-exported `@mdxe/rpc` itself, so this is not a breaking change for `mdxe` consumers.
  - `@mdxai/agentkit` overlapped the `autonomous-agents` primitive that `mdxai` already depends on. Use `autonomous-agents`.

  Consumers who installed either package directly must migrate to `rpc.do` / `autonomous-agents`; neither package will receive further releases.

### Patch Changes

- 15dcc82: Add `@mdxe/cli-core`, the leaf home of the resolvers mdxe's faces share (mdx-8je.26).

  `mdxe` depends on `@mdxe/hono`, so the HTTP faces could not import the `--format` ladder's `Accept` rung (`modeFromAccept`) or the labelled token-count oracle from `mdxe` without a dependency cycle. `src/cli/{context,caller,errors,tokens}.ts` move out of `mdxe` into `@mdxe/cli-core` (no runtime dependencies; node built-ins reached only through lazy imports), which both `mdxe` and `@mdxe/hono` now depend on. `mdxe` keeps re-exporting `OutputCtx`, `RenderMode`, `GlobalFlags`, `Caller`, `CliError` and `EXIT` from its `cli` entry, so no consumer import changes.

- Updated dependencies [15dcc82]
- Updated dependencies [c54a7a7]
  - @mdxe/cli-core@3.0.0
  - @mdxe/hono@3.0.0
  - @mdxe/deploy@3.0.0
  - @mdxe/fumadocs@3.0.0

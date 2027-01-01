# Roadmap

Bring prose, structured data and executable examples together in one portable document.

[Overview](README.md) · [Orchestrator brief](DEV.md)

## One document, two launch dates

- [ ] [`mdxe`](packages/mdxe/README.md#compile-a-digital-specs-feature) Build the workspace parser and link the separate feature compiler as described in the setup. Run `node --test packages/mdxe/tests/spec.integration.mjs` from the repository root.
- [ ] [`mdxe spec`](packages/mdxe/tests/spec.integration.mjs) Compile [launch.mdx](packages/mdxe/examples/launch.mdx) with text output and check for two cases and `No steps ran`. The JSON output preserves the single outline.
- [ ] [Execution host](packages/mdxe/examples/launch.mdx) Bind the declared vocabulary explicitly and run both cases against controlled examples. Check the API, tool and page outputs. Preview must say Friday and production must say Monday. Swap one title and verify that the affected case fails.

## Portable data across designs

- [ ] [`mdxld`](packages/mdxld) Preserve document identity, types and structured facts when parsing and serializing the example.
- [ ] [`mdxui` proposal](test/repo/mdxui-home.test.ts) Try the same typed facts and validation rules in a site and an app. Change the design without changing the shared fields. Keep renderer code external and assess type ownership separately before any move.

## TODO

The earlier list below records areas of interest. Use the [package inventory](README.md#package-architecture) for current ownership and the checks above for priorities. An unchecked item here may already have an implementation.

- [ ] `mdxe` Execute, Test, & Deploy MDX-based Agents, Apps, APIs, and Sites
  - [ ] `mdxe` SDK
    - [ ] `dev`
    - [ ] `test`
    - [ ] `build`
    - [ ] `start`
    - [ ] `deploy`
  - [ ] `mdxe` CLI
  - [ ] `mdxe` MCP `do`, `test`, & `deploy`
  - [ ] `@mdxe/workers`
  - [ ] `@mdxe/hono`
  - [ ] `@mdxe/isolate`
  - [ ] `@mdxe/vitest`
  - [ ] `@mdxe/ink`
- [ ] `mdxai` Manage, Deploy, & Run MDX-based AI Agents
  - [ ] `@mdxai/claude`
  - [ ] `@mdxai/mastra`
  - [ ] `@mdxai/vapi`
- [ ] `mdxdb` Create, Manage, & Publish MDX & URL-centric File System & Database
  - [ ] `mdxdb` SDK
    - [ ] `list`
    - [ ] `search`
    - [ ] `get`
    - [ ] `set`
    - [ ] `delete`
  - [ ] `mdxdb` CLI
  - [ ] `@mdxdb/fs`
  - [ ] `@mdxdb/sqlite`
  - [ ] `@mdxdb/do`
  - [ ] `@mdxdb/vectorize`
  - [ ] `@mdxdb/clickhouse`
  - [ ] `@mdxdb/api`
- [ ] `mdxld` Parse, Stringify, Validate, and Compile MDXLD Documents
- [ ] Verify external rendering adapters against the same input document.

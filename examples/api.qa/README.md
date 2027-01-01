# api.qa

The external third-party verifier for agent-first APIs.

## Overview

`api.qa/{domain}` returns a letter grade (A+–F) and a 10-point **AX score**
computed **only** from a target’s own published machine surfaces — llms.txt,
agents.json, icp.json, OpenAPI, MCP declaration, 402 offers. The verdict is
deterministic, replayable, and Ed25519-signed.

The design premise is Goodhart-resistance: *a fleet whose reward is
"api.qa-green" will attack the verifier before it fixes the product.* So api.qa
is the fitness function held **outside** the fleet’s write access — a verdict
that is a pure function of five inputs, none of them writable by the target
being verified.

## Why it can’t be gamed

- **Checks derived at run time** — no repo-local test files to rewrite.
- **Pinned-digest gate** — acceptance names a sha256 digest, not a file path;
  a mismatched spec refuses before any probe fires.
- **Held-out signing key** — attested verdicts are signed by a deploy secret;
  owning the code doesn’t let a fleet mint attested history.
- **Seeded determinism + replay** — same evidence re-judges to the same grade;
  no flake-mining, no overfitting to one run’s probes.
- **Honesty caps** — a lying surface caps the grade at C.

The anti-cheat core already works: 52 tests pass, and api.qa self-grades
**10/10 A+** through its own public protocols (`/self`, loopback, zero network).

## Surfaces (one core, three mounts)

- **Worker** — `GET api.qa/{domain}` grade pages, `GET /self`, `POST /verify`,
  `GET /offers/attested-run` (the 402 boundary).
- **CLI** — `npx autonomous-qa {domain}` (advisory, unsigned) and
  `npx autonomous-qa verify <url> --spec … --expect-digest …`.
- **MCP** — `verify_domain`, `discover_domain`, `verify_pinned_spec`.

The npm package is published as **`autonomous-qa`**.

## Offers

Keyless public verification is free — that is the guarantee. Money enters at
boundaries as structured 402 offers:

- **attested-run** — $5 one-time, on-demand signed verdict with embedded evidence.
- **ci-webhook** — $20/month, re-verify on every deploy.

## Getting Started

```bash
npx mdxe dev examples/api.qa
```

This example is the business-as-code (StoryBrand, Lean Canvas, landing, API,
MCP, app) for api.qa. The implementation and its threat model live in the
`api.qa` repo’s `DESIGN.md`.

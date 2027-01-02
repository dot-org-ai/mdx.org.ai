# mdx.org.ai

Bring prose, structured data and executable examples together in one portable document.

**For:** Authors and developers who want to read, validate and run examples from the same source.\
**Done when:** A host runs both cases compiled from `launch.mdx` and reports Friday for preview and Monday for production.\
**Not here:** Site composition, dashboard design, branded components and application permissions.

**Focus:** Preserve document meaning through parsing and compilation. Treat execution with an explicit host as a separate result.

**Counterexample:** Change the preview title to Monday. Only the preview case should fail. Compiling both cases without running them leaves execution unverified.

Start with the [roadmap](ROADMAP.md) and [repository rules](AGENTS.md). Keep execution explicit. Use the documented Workers runtime for executable content. Keep deployments and package releases separate from merging.

## You are the orchestrator

Check open work and choose one local outcome. Give a fresh contributor only the relevant inputs, allowed files, budget, expected result and one case that must fail.

Choose one mode. **Plan** defines the check. **Architecture** compares designs. **Simplify** proposes a removal with evidence of safety. Only **Implement** may edit assigned files. **Review** challenges the change. **Verify** tests the outcome.

Use a separate reviewer for the exact revision. Keep the original acceptance check independent of the author. Follow local tracking and delivery rules. Release approval stays separate.

Return the revision, evidence and first blocker. Route outside work to its owner with the smallest permitted example and expected versus actual behavior. Stop repeating an unchanged failure. Escalate decisions beyond your authority with a recommendation.

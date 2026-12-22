---
status: done
added: 2026-12-21
priority: medium
class: process
---

# pool:check --next should list free medium ideas

`pool:check --next` printed only in-flight claims and "blocked 15, gated 1, blocked-by 6", with no launchable medium brief. It should list free (unclaimed, unblocked) medium-priority ideas when no high one is launchable. Add a test with a fixture of ideas.

## Outcome

Listing already existed: `classedCandidates` never filtered by priority, so free medium ideas were printed as `candidate <slug> [small] ...`. The gap was ordering (alphabetical, so a medium could precede a high); `classedCandidates` in tools/ci/pool-check.ts now sorts high, medium, other (stable). Pinned by `tests/repo/pool-next-priority-order.test.ts` (high before medium; medium listed when no high is free; claimed, blocked and in-progress excluded).

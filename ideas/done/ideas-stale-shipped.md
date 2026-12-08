---
status: done
size: S
added: 2026-11-30
---

# Flag shipped ideas still in brainstorm

A tool (tools/ci) that lists ideas in ideas/brainstorm whose slug appears in a 'Merge ... (<slug>)' commit subject on main, so shipped ideas are moved to done. Test: a fixture idea with a matching merge subject is flagged. Wire it into the coordinator tick output as a one-line count.

## Done

Shipped as `pnpm ideas:shipped` (tools/ci/ideas-shipped.ts; the name `ideas-stale.ts` was already taken by the in-progress age report). Coordinator-tick wiring of the count is not done.

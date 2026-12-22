---
status: idea
added: 2026-12-22
priority: low
class: process
---
# Watch the online-result peer-gone flake

`tests/e2e/online-result.spec.ts` "Opponent gone after the stall timeout" failed once (nightly 70721eb: relay peer-gone 0 events after one sweep). A PC rerun with --repeat-each 3 passed 18/18 and no relay-level repro exists (see [online-peer-gone-sweep-1222](../done/online-peer-gone-sweep-1222.md)). It is recorded as an open P2 entry in `tools/ci/known-red.json`.

Done when: the spec stays green for 5 more nightly runs (close the known-red entry), or it fails again, in which case capture the relay sweep timing and fix the single-sweep race.

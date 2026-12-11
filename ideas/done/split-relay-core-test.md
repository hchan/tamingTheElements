---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split src/core/relay/core.test.ts

`src/core/relay/core.test.ts` was 462 lines (7 describe blocks). Split by describe group: `core.test.ts` keeps hello, queue, rooms and faults;
`core-match.test.ts` takes match phase, disconnect and resume, kill switch. The shared harness and `batch` helper moved to the non-test
`core-harness.ts`. Test-only change; `conformance-cases.ts` untouched.

Result: `it` count before 28, after 28 (15 + 13). Line counts: core.test.ts 200, core-match.test.ts 215, core-harness.ts 56.

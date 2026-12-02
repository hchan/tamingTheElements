---
status: done
added: 2026-12-02
---

# pool:check releases stale claims, warns on sim mismatch

## Problem

pool:check kept stale claims and did not warn when the claimed sim flag disagreed with the idea.

## Proposed fix

pool:check now releases stale claims, skips pacing on an own re-claim and warns on a sim mismatch (tools/ci/pool-check.ts, pool-check-next.ts, pool-pacing.ts).

## Test

tests/repo/pool-claim-hygiene.test.ts (new).

---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool-next-flags-merged-but-unmoved

## Goal

`pool:check --next` lists slugs whose work is already merged on main but whose idea file is still in brainstorm (found: cpu-slot-cancel-queued-gate-on-queue). Flag and exclude them so they are not relaunched.

## Files

tools/ci/pool-check.ts and its test.

## Acceptance

A test with a merged-but-unmoved slug shows it flagged and excluded from the next list. `gate:fast` green.

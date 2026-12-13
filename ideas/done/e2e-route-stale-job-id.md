---
status: done
added: 2026-12-13
priority: medium
---

# e2e router "ran on" line named an earlier attempt's job

The decide loop in `tools/ci/e2e-route.ts` printed `lastId` in the `e2e ran on:` line, so a later PC attempt that submitted nothing (for example the ping failed) named the previous attempt's job. It now prints this attempt's `note.id`, or the reattached `lastId` on a reattach step, else `?`.

Test: `tests/repo/e2e-route-stale-job-id.test.ts` (fails without the fix; reattach case stays green).

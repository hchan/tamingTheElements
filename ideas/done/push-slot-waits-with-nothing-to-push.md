---
status: done
added: 2026-12-30
class: bug
priority: medium
---

# Push slot waits 100 minutes with nothing to push

Seen 2026-12-30: main was already on origin, so the full run was skipped as already tested and no precheck row was written.
The 23:00 push slot waited for that row anyway (bounded at 100 min) and would then have recorded `pushed: false`, a false "not pushed".

## Outcome

`tools/ci/push-slot.ts` now finishes at once, recording pushed with no blocker, when origin/main already contains local main.
Test: `tests/repo/push-slot.test.ts` ("nothing ahead of origin"), which fails without the fix.

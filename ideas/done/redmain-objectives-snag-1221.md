---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: bug
---

# Red main - objectives tests still expect "capture"

The 6c8c76f merge (objectives-view-says-snag-1217) changed the chapter 2 objective line to "you need to snag",
but three older audit/mutation tests still asserted "you need to capture". The PC gate went red on b411108 and froze the merge queue.

## Outcome

Updated the expected strings in src/core/rules/objectives-audit-1218w.test.ts, objectives-mutation-1218cc.test.ts and
objectives-mutation-1218cg.test.ts. These are the failing-first tests: they fail on b411108 and pass after this change.
Follow-up: the merge's own cheap check does not run src/core tests, so wording changes in src/core can merge red.

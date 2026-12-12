---
status: done
priority: high
added: 2026-12-12
---

# nightly:status: reds already fixed by a done idea still say add to known-red

## Problem

`nightly:status` told the coordinator to add reds to known-red even when a done idea had already fixed them on main.

## Proposed fix

Reclassify such a red as fixed on main by the done idea, awaiting a green run.

## Test

tests/repo/nightly-fix-logic-report.test.ts covers findDoneIdea and makeFixedBy.

## Resolution (2026-12-12)

`nightly:status` reclassifies a red as `fixed on main by ideas/done/<slug>.md (commit <sha>), awaiting a green run` when an ideas/done file merged after the run cites its spec (`file:line` or exact title). Pure `findDoneIdea`/`makeFixedBy` in tools/ci/nightly-status-lines.ts, threaded through describeStatus, describeFix and morningReport; tests in tests/repo/nightly-fix-logic-report.test.ts.

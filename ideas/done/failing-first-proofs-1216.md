---
status: done
added: 2026-12-16
priority: low
---

# Failing-first proofs for today's tests (sim: no)

Each production line was mutated in a scratch edit, the test run, then the mutation checked out (never committed).

| Test | Mutation | Result |
| --- | --- | --- |
| tests/repo/merge-queue-revert-guard.test.ts | check 1 (branchDeleted) disabled | red (2 failed) |
| same | check 2 (branchTouched, evil merge) disabled | stayed green: finding; added the "evil merge" unit case, now red (1 failed), green restored |
| same | check 3 (droppedMain) disabled | red (1 failed) |
| src/game/app/survival-run.test.ts (NaN life) | `clampLifePm` returns non-finite as is | red (1 failed) |
| src/ui/screens/settings.dom.test.ts (Key Bindings link) | 'Key Bindings' changed to 'Key Bindingz' in settings.ts | red (1 failed) |
| tests/repo/merge-queue-idea-note.test.ts | file absent on main | skipped |

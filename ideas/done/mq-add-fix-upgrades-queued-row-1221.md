---
status: done
added: 2026-12-21
size: S
priority: medium
sim: no
class: bug
---

# mq-add --fix upgrades an already-queued row

`sh tools/ci/mq-add.sh --fix <branch>` on a branch already queued prints "NOT queued (already in queue at position N)" and does nothing. The upgrade (`upgradeToFix`, tools/ci/mq-runner-pure.ts) only happens in the `--wait` path. Fix rows run first (`nextRow`), so the coordinator needs to upgrade a queued non-fix row without waiting.

## Files

- tools/ci/mq-add-guard.ts
- tools/ci/mq-add.sh
- tests/repo/mq-add-fix-upgrades-queued-row.test.ts

Acceptance: async `--fix` on a queued non-fix row rewrites it in place as a fix row and prints `upgraded to --fix`; without `--fix` the "NOT queued" refusal is unchanged.

## Outcome

`mq-add.sh --fix <branch>` on an already-queued non-fix row now rewrites it in place as a fix row (guard `dup --fix`, `upgradeQueuedRow` reusing `upgradeToFix`) and prints `upgraded to --fix`; without `--fix` the NOT queued refusal is unchanged. Test: tests/repo/mq-add-fix-upgrades-queued-row.test.ts.

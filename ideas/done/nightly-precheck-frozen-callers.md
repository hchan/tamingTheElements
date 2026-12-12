---
status: idea
added: 2026-12-01
source: builder report c4
priority: medium
---

# Switch nightly callers to readPrecheckChecked

## Problem
After the 02:00 push, readPrecheck callers should use readPrecheckChecked so a frozen or unreadable precheck is a verdict, not a silent default.

## Evidence
From branch worktree-agent-aa492d2be7b1c39ad: nightly-e2e.ts:384, nightly-push.ts:143 and :379.

## Proposed fix
Switch the three callers to readPrecheckChecked and handle its error result.

## Test
Existing nightly tests plus one per caller for the unreadable case.

sim: no
size: S

## Progress (2026-12-10)
nightly-e2e.ts callers (not-run reason, `status()`) now use readPrecheckChecked (WP nightly-precheck-checked-e2e-callers, ideas/done). Still open: tools/ci/nightly-push.ts callers at lines 89, 143(?), 301, 379; that file is frozen until after the live 02:00 push.

## Done (2026-12-12)
nightly-push.ts callers (recordEarlyExit, pushCleanNight) use readPrecheckChecked; corrupt = named reason / blocker. Follow-up: push-slot.ts still uses readPrecheck at :87, :107, :123, :164.

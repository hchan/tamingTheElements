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
blocked-by: after 02:00 push (do not touch nightly scripts before the live push).

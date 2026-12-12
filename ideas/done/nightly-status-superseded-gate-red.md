---
status: done
priority: high
added: 2026-12-12
---

# nightly:status: a PC gate red followed by a green descendant still blocks the push

## Problem

`pnpm nightly:status` prints "blocked: open PC gate red d5b25a8 ... no push until a green gate follows it" (same for e1a7a37) although the PC gate went green at 7f7457d, a descendant of both. The lines are not computed live: they are the `blockers` stored in nightly-fix-status.json / nightly-push-status.json when the 07:30 run wrote them, before the green landed. pcGateRedBlockers (tools/ci/nightly-pc-gate.ts) already clears a red by a later descendant green, but only at write time, so the report keeps showing a superseded red.

## Proposed fix

Add `dropSupersededRedBlockers` (nightly-pc-gate.ts, pure given an ancestor probe): drop a stored "open PC gate red <sha7>" line when any PC gate green row (pc-runs.jsonl plus the run ledger) is a descendant of that red, wherever the green sits. `morningReport` takes an optional `pruneBlockers` hook applied to the fix and push blockers; `nightly:status` supplies it from the ledger and git. No edit to the frozen push files; an unreadable ledger keeps the lines.

## Test

tests/repo/nightly-status-superseded-gate-red.test.ts: red at A with green at descendant B gives no blocker; green only at a non-descendant, or a Mac green, keeps it; morningReport prints the line without the hook and not with it. It fails before the fix (the export does not exist).

## Done

2026-12-12: implemented in f9718b7a9 (merged by 87447eabb): `dropSupersededRedBlockers` in tools/ci/nightly-pc-gate.ts, `pruneBlockers` hook in `morningReport` (tools/ci/nightly-fix-logic-report.ts), wired in `nightly:status` (tools/ci/nightly-e2e.ts `pruneStaleRedBlockers`); tests/repo/nightly-status-superseded-gate-red.test.ts passes (4 tests). Evidence: `pnpm nightly:status` now prints no "open PC gate red" line for d5b25a8 or e1a7a37 (grep for both shas and "open PC gate red" finds nothing; only "blocked: gate:commit failed on the tested commit" remains).

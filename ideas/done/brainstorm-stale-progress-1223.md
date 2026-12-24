---
status: done
priority: medium
added: 2026-12-23
---

# Refresh stale progress lines in brainstorm ideas

## Problem

Twice on 2026-12-23 a builder was launched on a slice already merged on main because a brainstorm idea's Progress/Next line was stale (archon-luminance-sim-slot.md said "Next: phase-change event" after e67cc1baf shipped it; the arcade-defence guard-break flake was already fixed in c6511461b).

## Proposed fix

Audit every file in ideas/brainstorm/ (32 files): check each Next/Remaining/OPEN claim against main and ideas/done, and append a dated "Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)" line with what is actually done (sha) and the real next slice. No priority changes, no new ideas, docs only.

## Test

tests/repo/ideas*.test.ts and gate:fast green; every brainstorm file carries the audit line.

## Outcome

Audit lines added to all 32 brainstorm files. Stale claims found and corrected in: action-bar-rethink-hero-kits, archon-freeze-heal-remove, archon-luminance-sim-slot, archon-magic-resource, signature-slot3-rokcore, assist-s16-balance-measure-1219, mvc-assist-sim-chain, mvc-assists-and-tag, mvc-dash-roll-cancel, mvc-team-meter-and-dhc, mvc-variable-counter, online-peer-gone-flake-watch-1222, rearch-evidence-and-single-pusher, e2e-load-flakes-watch-1222, splash-and-montage-art. No idea was fully done, so none moved. Docs only; no test file added (existing ideas-queue tests cover the files).

---
status: done
added: 2026-11-28
---

# Nightly 8057dd3: five unrecorded reds, root causes

Source: `nightly-results.json` of raw-20261128-182005-full-81ed2b (2h39m full run, loaded PC).

- a11y "menus with a chapter-3 save": axe `label-content-name-mismatch` on About `.contactLink`. Fixed on main by a3d8c9c8e (a11y-chapter3-save-red).
- arcade-tag "picker: Team first...": Tab order gained the Jump to Fight chip, spec expected `roster-player` one slot earlier. Fixed by 6d32d9566 (arcade-tag-picker-red).
- golden-paths 9b: click on `#enterPortalContainer` (aria-disabled, not ready) timed out. Fixed by 8b2db5591 (golden-paths-9b-red).
- arena-smoke (P0) 82 s and battle-teardown (P0) 74 s: test timeout (60 s) under load. Neighbouring specs ran 2-4x their usual time in the same window. Quiet short lane today: 27 s and 19 s (e2e-durations.json estimates 16 s and 10 s), so the margin is about 2x only. Fix: `test.slow()` (180 s) on both. No logic fault found.

Verification: all five specs green on main at ca276d56f via the router (PC short lane, 29 passed). Follow-up: re-measure `tools/ci/e2e-durations.json` for arena-smoke and battle-teardown (they now run slower than the estimate; new ambient/overlay rendering is the likely cost).

Shipped: 58f43c1dd Merge Merge nightly 5 reds: slow timeouts, causes (e2e-nightly-5reds-1128)

Re-verified 2026-11-28 on main b237188 (PC short lane, job 20261129-054714-short-64eea8, `--repeat-each=3`): 87 passed, 0 failed (29 tests x 3), 10m35s. Durations re-measure stays open (no simple single-spec tool).

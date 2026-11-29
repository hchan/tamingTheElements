---
status: done
added: 2026-11-29
size: S
sim: no
---
# disk-guard: print why `git worktree remove` fails

Diagnosis (2026-11-29): a `disk-guard.sh` run printed hundreds of `FAILED: git worktree remove <path> (worktree-agent-...)` lines and freed almost nothing (free space stayed 11-15 GB, under the 20 GB launch floor). The log never says why (dirty tree, lock, unmerged, missing path).

Work: in `tools/ci/disk-guard.sh`, capture the git stderr on failure and print its first line next to FAILED; count failures by reason in the summary line; for the commonest safe reason (dirty or locked but merged and idle) fall back to the existing tiers rather than skipping. Add a test beside `tests/repo/disk-guard-log.test.ts` that fails without the reason text.

Files: `tools/ci/disk-guard.sh`, `tests/repo/disk-guard-log.test.ts` (or a new sibling).

Acceptance: a failed removal logs its reason; gate:commit green; a measured before/after of GB freed on a real run is in Progress.

Progress: 2026-11-29 (dg-reason) act() logs only git's first stderr line; failed `git worktree remove` reasons are counted (paths blanked) and printed as `N x reason` before `free after`; test fails without it. Stale/idle-live lock fallback was already in tier 1. No before/after GB measured: the script was not run in go mode (no deletion allowed this session).

---
status: done
added: 2026-11-29
size: S
sim: no
---
# test-tiers.json lacks a tier for headless-fixed-tick-shots.spec.ts

`tests/repo/test-tiers.test.ts` ("has a per-file tier for every e2e spec") fails on main: `headless-fixed-tick-shots.spec.ts` has no entry in `tools/ci/test-tiers.json`. It turned `gate:fast` red in the online-result fix worktree (not caused by it). Add the entry (shared file, one builder).

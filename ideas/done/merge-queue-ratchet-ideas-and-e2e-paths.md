---
status: done
added: 2026-12-11
sim: no
blocked-by: nightly pushed (tools/ci/merge-queue* is frozen in tools/ci/pool-frozen.ts until after the 02:00 push)
priority: medium
---

# Merge-queue ratchet misses ideas/ and tests/e2e/ content errors

Found by the 2026-12-11 planner while reading `process-pc-gate-unit-flakes` (the `ideas-queue` and `e2e-idea-paths` unit reds came from merged commits). `chain-merge-precheck-idea-slug` only checks slugs, so it does not cover this.

- `RATCHET_TESTS_BY_PATH` (`tools/ci/merge-queue-pure.ts:184-193`) never runs `tests/repo/e2e-idea-paths.test.ts`.
- With `.claude/no-laptop-gates.on` set, `postMergeSteps('skip')` runs only the typecheck, so even the `ideas/` ratchet (`ideas-queue`) is skipped. That is how 55996e4d2 merged a done file still marked `status: idea`.

Fix (S, 2 files plus a test): add `e2e-idea-paths` to the `ideas/` and `tests/e2e/` entries and keep the ratchet step in skip mode. The test fails on current code.

Done 2026-12-12: both halves had already shipped (IDEA_PATH_TESTS in RATCHET_TESTS_BY_PATH; skip mode runs the ideas/ and docs/ ratchets, see tests/repo/merge-queue-skip-ideas-ratchet.test.ts and merge-queue-e2e-idea-paths-ratchet.test.ts). This slice fixed the stale postMergeSteps comment and the no-laptop-gates test title, and added a skip-mode test. src/ and tests/e2e/ ratchets stay out of skip mode on purpose (pinned by merge-queue-skip-ideas-ratchet.test.ts: no extra laptop load).

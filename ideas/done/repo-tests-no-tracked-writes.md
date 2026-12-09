---
status: done
added: 2026-12-02
---

# Repo tests must not write tracked files

## Problem

`corepack pnpm -s exec vitest run --project repo tests/repo` modified the tracked file docs/PARITY.md as a side effect (reported 06:38 on main 45edcde). A test run must never dirty the tree. tests/repo/parity.test.ts only reads it, so the writer is elsewhere.

## Findings (2026-12-02, builder, measured)

- Two full runs of the repo project on 45edcde in a fresh worktree (620 files, 2 unrelated reds: base-check script pin, process-scenarios isFrozen) left `git status --porcelain` empty, and `find -newermt` over every tracked file found none touched after the run started. docs/PARITY.md kept its checkout mtime. Not reproduced.
- The only code in the repo that writes under docs/ is `tools/ci/idea-move.ts` (`rewriteDocPaths`, CLI branch only). docs/PARITY.md cites `ideas/brainstorm/nightly-push-rest-tier-it-fails.md` and `ideas/done/clear-of-pops-pingpong.md`, so an `idea:move` of either slug rewrites it. No test and no tool spawns idea-move; tests/repo/idea-move.test.ts only calls the pure functions. Likeliest cause: an `idea:move` run by the reporting builder or a sibling session in the same tree, not the test run.
- tools/ci/idea-relink.ts writes only ideas/ and known-red.json; its test uses a mkdtemp root and the real-repo case passes `write=false`.

## Proposed fix

A post-run tracked-file guard instead of a guess at the writer: in the repo project's vitest globalSetup, record `git diff --name-only` plus content hashes of tracked files before, and fail the run in teardown naming any tracked file that changed. Needs vitest.config (risk row), so it is a separate WP. If the reporter can reproduce, capture `git status --porcelain` right after the run and the exact command history first.

## Test

A tests/repo test that spawns a tiny vitest run against a fixture test which writes a tracked file in a mkdtemp git repo and asserts the guard fails it.

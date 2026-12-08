---
status: done
added: 2026-12-02
---

# Test recordAndFile (flake-idea CLI hook)

## Problem

`recordAndFile` in tools/ci/flake-idea.ts reads tools/ci/flake-nights.json, records a night, writes the file back and files idea files. No test calls it (`grep -rnw recordAndFile tests` is empty); only the pure helpers are covered, so the read-modify-write and dedup glue is unpinned.

## Proposed fix

Add tests/repo/flake-idea-record-and-file.test.ts using the existing `root` parameter with fixtures under the worktree `.scratch/`. Cases: night recorded and capped at NIGHTS_KEPT; same-date rows summed; idea written once and not duplicated; corrupt history file throws and is left untouched (no silent reset to empty).

## Test

`corepack pnpm exec vitest run tests/repo/flake-idea-record-and-file.test.ts`; mutation: skipping the existsSync dedup in fileFlakyIdeas must fail a case.

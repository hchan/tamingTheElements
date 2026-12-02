---
status: done
added: 2026-12-01
sim: no
size: S
---

# builder-typecheck-matches-merge

## Problem

A builder reported `tsc --noEmit` clean while merge:queue typecheck failed with TS5097 (a `.ts` import extension) in tools/ci/e2e-nightly-set.ts. Find out why plain tsc differed (for example a different tsconfig).

## Proposed fix

Builder briefs and check:builder run `corepack pnpm typecheck`, the same command merge:queue runs.

## Test

check:builder runs the same typecheck command as merge:queue (a test compares the two).

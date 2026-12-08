---
status: done
added: 2026-12-02
---

# Pin ideaKeys in pool-parallel-cap with a direct test

## Problem
`ideaKeys` (tools/ci/pool-parallel-cap.ts) yields the contention keys the union-find in `parallelCap` relies on: shared files named in an idea's text, plus `sim` for sim briefs. Only `parallelCap` is tested, so a wrong key list (dropped `sim`, wrong order, unmentioned files leaking in) can hide behind a coincidentally right group count.

## Proposed fix
Add tests/repo/pool-parallel-cap-idea-keys.test.ts calling the already exported `ideaKeys` directly. No source change.

## Test
Shared-file mention returns the file; `sim: yes` adds `sim`; both gives file then `sim`; neither gives `[]`; an unmentioned shared file is omitted. Mutation: drop the `hasSimYes` branch and the sim case fails.

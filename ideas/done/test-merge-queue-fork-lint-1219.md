---
status: done
added: 2026-12-19
sim: no
size: S
priority: medium
---

# Tests for merge-queue-fork and merge-queue-lint

`pool:check --next` lists `tools/ci/merge-queue-fork.ts` and `tools/ci/merge-queue-lint.ts` as untested. Add tests for their exported behaviour (pure functions directly; git helpers against a temp repo under `.scratch/`). No source change unless a real bug turns up.

## Files

- `tests/repo/merge-queue-fork.test.ts`
- `tests/repo/merge-queue-lint.test.ts`

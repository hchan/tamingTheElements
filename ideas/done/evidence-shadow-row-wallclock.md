---
status: done
added: 2026-12-02
sim: no
size: S
---

# Evidence-shadow rows need a real wall clock

## Problem

The `at` field of evidence-shadow.jsonl rows (branch worktree-agent-ae27ad112266f2b85) comes from the injected `d.now()`; the nightly-push and nightly-fix-land callers may not inject a real clock, so rows could lack wall time.

## Proposed fix

Check both callers inject a real clock so rows carry wall time.

## Test

A caller test asserts `at` is a plausible epoch ms.

Finding (builder): both callers (nightly-push pushThroughPusher, nightly-fix-land pushMerged) inject a real wall clock; tests/repo/evidence-shadow-row-wallclock.test.ts pins row.at to d.now().getTime() for both. No source change needed.

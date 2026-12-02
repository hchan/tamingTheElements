---
status: done
added: 2026-12-02
---

# Move merged ideas to done

## Problem

pool:check --next --all listed five ideas as merged but not moved to done, plus a twin and stale e2e duration entry.

## Proposed fix

Move the five idea files to ideas/done with status done, drop the brainstorm twin of bake-rig-check-cache, and set hero-scale.spec.ts to 3 tests in tools/ci/e2e-durations.json.

## Test

tests/repo/ideas-queue.test.ts and the other tests/repo/ideas tests pass.

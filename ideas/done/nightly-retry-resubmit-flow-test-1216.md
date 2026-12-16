---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Test the whole nightly retry re-submit flow

Unit pieces of the queue-starved retry re-submit were tested, but no test walked the flow. tests/repo/nightly-fix-retry-resubmit-flow.test.ts drives fix() with the existing harness (fake clock, wrapped `run`): starved retry, one re-submit at RESUBMIT_TIMEOUT_MS, a second starvation stops with cause queued-never-started and no third submit. No tools/ci change was needed. Mutation check: a `while` instead of `if` in nightly-fix-prep.ts makes it fail.

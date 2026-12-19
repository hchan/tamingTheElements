---
status: done
added: 2026-12-19
sim: no
size: S
priority: medium
---

# Pin the nightly resubmit count marker

`bumpResubmitCount` and `readResubmitCount` (tools/ci/nightly-resubmit.ts) hold the one-resubmit cap per lost run but had no direct test. Add one: two bumps give 2 for the same startedAt, a new startedAt resets, a missing dir is created, absent state reads 0.

## Files

- tests/repo/nightly-resubmit-count.test.ts

---
status: done
added: 2026-12-08
priority: low
---

# Merge runner must keep and retry rc=13 entries

The coordinator's ~/claudetmp merge runner (outside the repo) drops queue entries whose merge returns rc=13 (PC-gate freeze); it should keep them and retry once the freeze lifts.
Repo state: tools/ci/merge-held-pure.ts and `merge:queue --retry-held` (tests/repo/merge-queue-held.test.ts) already hold and replay rc 13 merges, but there is no in-repo equivalent of the runner script itself.
Move the runner into tools/ci/ (or retire it in favour of `merge:queue --retry-held`), with a test that an rc=13 entry stays queued.
Acceptance: no rc=13 entry is lost; the runner no longer lives only in ~/claudetmp.

## Resolution

Already shipped in commit 2cd5559ab (`keepsRow` keeps rc 6/13/17 in tools/ci/mq-runner-pure.ts; tests/repo/mq-runner.test.ts).

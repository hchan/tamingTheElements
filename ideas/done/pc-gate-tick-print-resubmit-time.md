---
status: done
added: 2026-12-17
priority: low
---
# pc:gate tick queues the 07:00 resubmit

Goal: when pc:gate tick skips because of the nightly window, record a due-at timestamp and print 'resubmits at 07:00' once, so coordinator ticks do not rediscover it. Files: tools/ci/pc-gate*.ts, test in tests/repo.

Outcome: done 2026-12-19, pc:gate tick records and prints the resubmit due time once (tools/ci/pc-gate-resubmit.ts); tests/repo/pc-gate-resubmit-time.test.ts.

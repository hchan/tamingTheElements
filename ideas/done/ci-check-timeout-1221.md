---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# CI check job hits its 15-minute timeout and skips the Pages deploy

The `check` job in .github/workflows/ci.yml grew from 11 min (2026-12-20 06:00Z) through 12, 13 and 14 min to a cancellation at its 15-minute timeout on the 2026-12-21 09:23Z dispatch, so pages-build and deploy were skipped.

## Outcome

Raised the check job's timeout-minutes to 25 (the repo is public, so minutes are free). tests/repo/ci-check-timeout.test.ts pins at least 25 and fails on the old ci.yml. Follow-up worth a look: why the check job keeps growing by about a minute a day.

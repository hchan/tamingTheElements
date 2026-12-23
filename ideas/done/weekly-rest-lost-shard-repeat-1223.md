---
status: done
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---

# Weekly rest: a lost job repeats its shard, Mon/Tue prechecks are retried

Follow-ups from weekly-rest-shards-same-week-1223:

1. A lost weekly rest job's resubmit takes the next shard instead of repeating the lost one, so that shard is skipped for 3 weeks.
2. The 11:30 precheck retry runs only on Sunday, so a failed Mon/Tue precheck is not retried.

## Outcome

Both parts done. tests/repo/weekly-rest-shard.test.ts (lost job repeats its shard) and tests/repo/nightly-rest-retry.test.ts (rest retry jobs on weekdays 0, 1, 2); both fail on main.

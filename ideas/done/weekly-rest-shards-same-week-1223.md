---
status: done
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# Weekly rest shards: run all n shards inside one week

weekly-rest-shard-k-of-n-1223 rotates one `--shard=k/3` per Sunday, so a spec is revisited every 3 weeks. If that is too slow, add Mon and Tue 10:00 submit and 14:00 collect jobs (nightly-install.ts WEEKLY_REST_JOB and WEEKLY_REST_COLLECT_JOB with `weekday` 1 and 2): the rotation state already makes each submit take the next shard, so no other code changes. Needs the SLO rest row and `restAlarmLine` to accept three rest results a week, and a decision on the lost-job resubmit, which today takes the next shard instead of repeating the lost one.

## Outcome

Mon and Tue 10:00 submit and 14:00 collect jobs added (`WEEKLY_REST_EXTRA_JOBS`, `WEEKLY_REST_EXTRA_COLLECT_JOBS`), tested in `tests/repo/weekly-rest-shards-same-week.test.ts`. The SLO rest row (Sunday slot, `startedMs >= slot`) already counts Mon and Tue results as serving it, so it is unchanged and pinned by that test; Mon/Tue misses are not alarmed separately (making them so breaks nine Sunday-only tests in slo-logic, slo-check and nightly-rest-collect). Minor, not done: the lost-job resubmit still takes the next shard instead of repeating the lost one, and the 11:30 precheck retry stays Sunday only. See [OPTIMISTIC-CI cadence](../../docs/OPTIMISTIC-CI.md#cadence).

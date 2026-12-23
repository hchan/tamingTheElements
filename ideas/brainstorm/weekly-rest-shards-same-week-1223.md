---
status: idea
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# Weekly rest shards: run all n shards inside one week

weekly-rest-shard-k-of-n-1223 rotates one `--shard=k/3` per Sunday, so a spec is revisited every 3 weeks. If that is too slow, add Mon and Tue 10:00 submit and 14:00 collect jobs (nightly-install.ts WEEKLY_REST_JOB and WEEKLY_REST_COLLECT_JOB with `weekday` 1 and 2): the rotation state already makes each submit take the next shard, so no other code changes. Needs the SLO rest row and `restAlarmLine` to accept three rest results a week, and a decision on the lost-job resubmit, which today takes the next shard instead of repeating the lost one.

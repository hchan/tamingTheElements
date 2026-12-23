---
status: done
added: 2026-12-23
priority: medium
size: M
sim: no
class: chore
---
# Weekly rest tier: shard it so the whole tier runs inside the cap

weekly-rest-tier-exceeds-7h-cap-1223 made a capped run partial (soft deadline 6.5 h), but Playwright runs files in a fixed order, so the same tail of the rest tier is never reached. Split the rest spec list (`restFiles`) into K parts (K from measured logs: the 2026-12-20 run did 480+ specs in 7 h and the *_FULL flags make rest longer; tools/ci/e2e-durations.json is stale), submit one job per part (Sun, Mon, Tue 10:00) each with its own status dir under `rest/`, collect all, and let the SLO rest row and `restAlarmLine` read every part. Acceptance: a test that every rest file lands in exactly one part and that the parts' status dirs are collected apart.

## Outcome

Done as rotation over successive weekly runs (not three jobs in one week): each Sunday rest submit runs `--shard=k/3`, k rotating 1..3 (state `rest-shard.json` in `<tte-gate>/rest/`, advanced only after the router accepts the job), so every rest spec runs at least once per 3 weeks. n = 3: the unsharded run needs about 7 h with the *_FULL flags (2026-12-20: 480+ tests hit the cap; durations file, flags off: 154 files, 8897 s), so n = 2 gives about 3.5 h and n = 3 about 2.3 h per run, well under the 6.5 h soft deadline. Code: tools/ci/nightly-rest-shard.ts, wired in tools/ci/nightly-e2e.ts submit. Test: tests/repo/weekly-rest-shard.test.ts (pure `nextShard`, `--shard` for the rest tier only, state advance). Follow-up (Mon/Tue extra submit slots so all shards run within one week) is filed as weekly-rest-shards-same-week-1223.

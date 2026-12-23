---
status: in-progress
added: 2026-12-23
priority: medium
size: M
sim: no
class: chore
---
# Weekly rest tier: shard it so the whole tier runs inside the cap

weekly-rest-tier-exceeds-7h-cap-1223 made a capped run partial (soft deadline 6.5 h), but Playwright runs files in a fixed order, so the same tail of the rest tier is never reached. Split the rest spec list (`restFiles`) into K parts (K from measured logs: the 2026-12-20 run did 480+ specs in 7 h and the *_FULL flags make rest longer; tools/ci/e2e-durations.json is stale), submit one job per part (Sun, Mon, Tue 10:00) each with its own status dir under `rest/`, collect all, and let the SLO rest row and `restAlarmLine` read every part. Acceptance: a test that every rest file lands in exactly one part and that the parts' status dirs are collected apart.

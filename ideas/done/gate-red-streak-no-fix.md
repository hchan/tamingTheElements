---
status: done
added: 2026-12-01
---

# Gate red streak with no fix and no escalating alarm (sim: no, size S)

Fact (`pnpm -s pc:greens --json`, local 2026-12-01): 12 consecutive PC gate runs red from 18:21 to 19:38 ("test 1 failed", twice "size:check 1 failed"); at 21:00 five repo tests were still red on main.

## Findings (read-only, measured 2026-12-01 21:11 local)

1. The fixer was not loaded during the streak. `d8a78ccf7` (Schedule redmain:fix via launchd tick) merged at 17:56, but the installed plist `~/Library/LaunchAgents/dev.tte.redmain-fix-tick.plist` is dated 20:57 (after `nightly-install-check` 18:38 only started to LIST unloaded jobs; nobody ran it). `~/Library/Logs/dev.tte.redmain-fix-tick.log` holds 2 lines, both `redmain:fix: main is green` at 21:07; there is no `redmain-status.json` in `.git/tte-gate`, so the fixer never decided on any red, never bisected and filed no brief for the 18:21-19:38 streak.
2. The alarm side wrote one RED line per new red sha, but nothing escalated a long streak. `~/claudetmp/pc-gate-notify.log` carries lines such as `2026-12-02T02:32:16Z pc-gate RED sha=4fa986f stage=test FAIL test 209.4 s run=...` and `... RED sha=ba32f40 stage=size:check FAIL size:check 0.5 s ...` (UTC; each a different sha, so dedupe `red:<sha>:<stage>` never collapses them), followed by a `HEARTBEAT state=red`. Those lines have no file:line for test reds (detail starts with `FAIL test`), and the stalled/missed alarms (`stalledAlarms`, `missedLine`) only cover not-run, pending and missed slots, never "red for N minutes". A red that the PC gate keeps verifying is "healthy" to every alarm.
3. The red went unseen because every red run counted as a fresh event; no line says "this is the Nth red in a row since <firstRedSha>, last green <sha>".

## Fix (slice A, done by this WP)

`stalledAlarms` gets a `red-streak` condition: an open red (`redSince`, `firstRedSha`) older than `STALLED_RED_MIN` (60 min) writes `RED sha=... stage=stalled red since <firstRed> for N min (failed: ...), last green <sha>`, once per clock-hour slot, daytime only (same dedupe as the other stalled lines).

## Progress

- DONE slice A: red-streak line in stalledAlarms (tools/ci/pc-gate-notify.ts), test in tests/repo/pc-gate-early-alarm.test.ts.
- DONE slice B (tick line): `nightly:install --check` prints `RED nightly-install: <label> not loaded|stale` and exits 3 (tools/ci/nightly-install.ts:119-140, 4af384d2a); `coord:tick` now runs it (STEPS.install) and shows each RED line (tools/ci/coord-tick.ts); test `shows a launchd job that is not loaded in the tick output` in tests/repo/coord-tick.test.ts fails without the change (confirmed by revert).
- DONE slice B (SLO finding): slo:check adds a `launchd` warn finding from `nightly:install --check` (injectable reader; tools/ci/slo-check.ts, tests/repo/slo-check.test.ts). Item (b) readMainLogChecked: slo-check already uses tryReadMainLog (git failure = slo-inputs warn).
- DONE slice C: redmain:fix ends every pass with a status outcome (`green`, `waiting:..`, `cannot-act:..` plus a `RED redmain:fix cannot act` line): tools/ci/redmain-fix.ts:91-100, passOutcome in tools/ci/redmain-fix-logic.ts:208-212, test tests/repo/redmain-fix-status.test.ts (26a4d1f34).

---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Stale claims audit pass 4: README, ARCHITECTURE, DETERMINISM, PARITY, offload-routes note

Method as passes 1-3 (claims checked against code, package.json, git grep). Only one claim was proven stale; docs/REPO-MAP.md and CLAUDE.md were not touched.

| # | Doc | Claim | Verdict | Evidence |
| --- | --- | --- | --- | --- |
| 1 | tools/ci/offload-routes.json | pc-gate "about every 30 min" | STALE, fixed to "hourly (only if main changed)" | docs/OPTIMISTIC-CI.md#cadence row "Hourly, 07:00-22:30, only if main changed"; the 5 min launchd tick (`PC_GATE_INTERVAL_SEC` 300) only collects/submits; no test pins the text (`offload-routes.test.ts` checks other jobs' notes) |
| 2 | README | Node 22, pnpm via packageManager | ok | `.nvmrc` 22, `packageManager` pnpm@10.34.9 |
| 3 | README | all 23 listed scripts (`dev` .. `format`) | ok | each key exists in package.json; `format` echoes "not yet", exit 1; `e2e:pages` -> e2e-route pages |
| 4 | README | linked docs (ART-REFERENCES, BALANCE-24-REPORT, CC-ANIMATION-AUDIT, ROUND-PACING, README, legacy/ARCHIVE) | ok | files exist |
| 5 | ARCHITECTURE | 10 depcruise rule names | ok | all in .dependency-cruiser.cjs |
| 6 | ARCHITECTURE | menu-index, lazy-index, menu-index test, ADRs 0002/0005/0014/0017, NETCODE, PERFORMANCE | ok | files exist |
| 7 | ARCHITECTURE | 20 system slots in order | ok | `SYSTEMS` in src/core/sim/step.ts |
| 8 | ARCHITECTURE | `MAX_ENTITIES = 64`; driver 250 ms clamp, 5 ticks | ok | state.ts; fixed-step-driver.ts |
| 9 | ARCHITECTURE | Command bits 0..16 (dash 11 .. run 16), assist bit 17 | ok | commands.ts |
| 10 | ARCHITECTURE | super freeze 16, weather 500 ticks, wound pulse 30, tag invuln 20 | ok | `SUPER_FREEZE_TICKS`, `WEATHER_TICKS`, `WOUND_PULSE_TICKS`, `TAG_INVULN_TICKS` |
| 11 | ARCHITECTURE/DETERMINISM | `HASH_INTERVAL = 50` | ok | replay/format.ts |
| 12 | DETERMINISM | arena 1920, start x 480 / 1360, weather lockout 50, KO slow-mo 60, meter +20 per cast | ok | arcade.ts constants; (1920-1280)/2+320=480 |
| 13 | DETERMINISM | `SIM_VERSION n` history entries (32 .. 152) and 20+ source paths/tests/tools | ok | current SIM_VERSION is 166; entries are dated history, not "current" claims; all cited files exist |
| 14 | DETERMINISM | `STUN_IMMUNE_TICKS` 30, `RUN_INVULN_TICKS` 6, `PUSH_APART_PX` 2, Sandstorm 900, Gale 1100 | ok | arcade.ts. Per-version values (e.g. v104 `JUGGLE_STUN_STEP` 2 -> 6) are history; the code has since retuned them (now 4 / 60 / 66) |
| 15 | PARITY | `END_DELAY_MS` 1200, abilities 17 + 13, 14 legacy characters, swap cooldown 250 | ok | arena-match-end.ts, abilities-a.test.ts, TAG_COOLDOWN_TICKS comment "Classic 250" |

Nothing else needed filing.

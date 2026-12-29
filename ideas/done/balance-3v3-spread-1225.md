---
status: done
priority: medium
added: 2026-12-25
sim: yes
size: M
---

# balance-3v3-spread-1225

Goal: Narrow the hero win rates in 3v3. Measured 2026-12-25 on main 822191297 (assist off, seeds 1 to 64, 1472 games per hero): lavax 30.2 %, treenoc 33.9 %, abyssor 34.5 %, durrok 36.3 %, nykra 38.0 %; sindarosa 65.1 %, glimmaw 61.2 %, kindrel 60.1 %. 1v1 at the same version runs from 40.2 to 59.5 %.

Files: src/core/data (3v3 life factors only, so 1v1 and 2v2 numbers do not move), docs/BALANCE.md, SIM bump and goldens if a 3v3 golden moves.

Test: a data test pinning the 3v3 factors; the measurement is `sim:match --tournament --ruleset arcade --team-size 3 --roster released`, 64 seeds (about 75 minutes on one Mac core).

Acceptance: every hero inside 40 to 60 % in 3v3 at 64 seeds; 1v1 and 2v2 results unchanged.

Progress 2026-12-27: tool slice done (`balance:pc --team-size 3 --seeds-3v3 N`, docs/BALANCE.md "3v3 (no baseline yet)"). Next: measure on main after the partner assist merge, then tune the 3v3 life factors (`ARCADE_3V3_LIFE_ADJ_PM` in `src/core/sim/arcade-numbers.ts`; it is not in src/core/data).

Progress 2026-12-29: `ARCADE_3V3_LIFE_ADJ_PM` re-fit on SIM_VERSION 192 (docs/BALANCE.md "3v3 re-fit"): 44.0 to 55.4 % at 32 seeds (measurement; 29.7 to 71.3 % before at 64 seeds). Then the full 24-hero 64-seed run on the committed table (see Outcome).

## Outcome

Shipped in SIM_VERSION 192: a re-fit of `ARCADE_3V3_LIFE_ADJ_PM` (`src/core/sim/arcade-numbers.ts`), and nothing else for
this idea. Only a side of three heroes reads it (three-against-two fights included), so this step leaves 1v1 and 2v2 life as
it was. The Arcade goldens with a three-hero side (cc, elemental, tag3, traps, weather) were re-recorded.

Tests: `src/core/sim/arcade-numbers-team-life.test.ts` pins the 3v3 life of all 24 heroes and that the table moves team size
3 only; `src/core/sim/arcade-numbers.test.ts` pins sample values; `tests/repo/replay-fixtures.test.ts` replays the goldens.

Acceptance met: at 64 seeds (17,664 matches) every hero wins 44.0 % (Glimmaw) to 57.1 % (Umbrel), inside 40 to 60 %. The
table is in docs/BALANCE.md "3v3 re-fit".

3v3 match length: median round 68.0 s, 3.1 % of rounds end on time (docs/BALANCE.md).

The 3v3 win rates are guarded by tests/fixtures/balance/arcade-3v3-baseline.json, added by
`balance-3v3-baseline-guard-1229`.

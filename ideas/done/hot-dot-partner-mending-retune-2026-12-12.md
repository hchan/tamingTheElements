---
status: done
added: 2026-12-12
priority: low
sim: no
size: S
---

# Partner mending retune: 3 candidates, 2v2, 64 seeds (measurement only)

Feeds [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Slice of that idea (pool:check exit 13, no own idea file). No src/core, tools, golden or baseline change; both flags stay false.

## Method (measurement)

Tree: main at 078f5c676. Arcade 2v2, full roster (24 heroes), scripted agents, 64 seeds as four sets of 16 (`--seed` 1, 17, 33, 49), 17664 matches per arm. Command per set: `tsx tools/sim/run-match.ts --tournament --ruleset arcade --team-size 2 --agents scripted,scripted --seeds 16 --seed S --roster full --json`, run from a scratch copy of src/tools per arm (in `.scratch/`, not committed) with in-memory edits. Four processes at a time under one `cpu-slot`. Win rate = pooled score / games.

Control ("off") has `withOverTime` on (otherwise the HOT flags are inert) and `HOT_ENABLED` / `HOT_PARTNER_ENABLED` both false, so burning/venom riders are in every arm and only the mending change is measured.

Arms (all with HOT_ENABLED and HOT_PARTNER_ENABLED true):
- A: current `PARTNER_MEND_PM = 500`, mending period 50 / duration 250 (5 pulses).
- B: `PARTNER_MEND_PM = 250` (partner pulse heals a quarter: 2 becomes 0 by integer truncation of 2 x 250 / 1000, so a partner pulse heals 0; see caveat).
- C: PM 500, mending period 75 / duration 225 (3 pulses, self total 6 instead of 10).

Caveat for B: `trunc(2 * 250 / 1000) = 0`, so B means partner mending heals nothing and only self mending (HOT alone) remains active. It is an effective "partner mending off" arm, not a real quarter heal. Read it as a floor, not a candidate to ship.

## Results (vs off)

| arm | heroes at 3pp or more (off, on, delta; per-set deltas) | max delta | spread off to on (pp) | stalemates / timeouts | mean ticks |
|---|---|---|---|---|---|
| A (PM 500) | wispera 54.9, 58.6, +3.7 (8.7 / 1.9 / 3.0 / 1.1) | 3.7 (wispera) | 18.1 to 19.8 | 0 / 0 | 8099 to 8097 |
| B (PM 250 = 0) | none | 1.2 (wispera) | 18.1 to 19.2 | 0 / 0 | 8099 to 8096 |
| C (PM 500, period 75, dur 225) | none | 2.1 (umbrel) | 18.1 to 19.3 | 0 / 0 | 8099 to 8086 |

Spread = max minus min hero win rate: off cyclonius 40.4 to lavax 58.6; A cyclonius 38.8 to lavax 58.6; B 39.7 to 58.8; C 39.3 to 58.6.

## Verdict

All three GO by the 5 pp rule at 64 seeds (no hero at 5 pp). Wispera is the only hero over 3 pp, in A only (+3.7; the first set alone is +8.7, later sets +1.1 to +3.0, so seed-set noise is large, about 3 pp, estimate). Best GO candidate: C (PM 500, period 75, duration 225): max 2.1 pp, nobody at 3 pp, real partner heal kept. A (the current shipped data) is also GO but leaves wispera at +3.7. B is only a floor (partner heal truncates to 0). No stalemate or timeout rise in any arm.

Next, if wanted: the flags flip is a src/core data change with SIM_VERSION bump and golden/baseline re-record, owner/coordinator call. 1v1 is unaffected (partner mending needs a partner).

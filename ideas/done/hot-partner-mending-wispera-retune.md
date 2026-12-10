---
status: done
priority: medium
added: 2026-12-10
---
# Retune partner mending for wispera (PARTNER_MEND_PM)

Parent: [hot-dot-abilities](../brainstorm/hot-dot-abilities.md). Partner mending (`HOT_PARTNER_ENABLED`, dark) was NO-GO on wispera (+5.5 / +7.6pp, [hot-dot-hot-2v2-seeds-measure-slice](hot-dot-hot-2v2-seeds-measure-slice.md)).

Change: `PARTNER_MEND_PM = 500` in `src/core/sim/systems/arcade/over-time.ts`. A mending pulse on a hero other than its source (the partner `mendTarget` picked) heals amount x 500 / 1000 (2 becomes 1); a self mend stays full. Integer math, no flag flips committed (both flags stay false, goldens unchanged, no SIM_VERSION bump). Tests in `ot-hot-partner.test.ts`: partner pulse scaled, self pulse full, flags off no change.

Measurement (measurement, 2026-12-10): `tools/sim/run-match.ts --tournament --ruleset arcade --team-size 2 --ai-level 3 --seeds 24`, seed 1 and seed 1001, 24 pairs as released. Control = withOverTime forced on; then +HOT_ENABLED; then +HOT_ENABLED+HOT_PARTNER_ENABLED (forced locally in source, reverted). The control moved since the earlier note (wispera 45.8 / 48.1 vs 50.5 / 51.8) because main changed; deltas are pp vs this control.

| set | wispera ctl | HOT alone | HOT + partner (500 pm) | worst other (partner) |
|---|---|---|---|---|
| seed 1 | 45.8% | +5.0 | +4.6 | ishimi -1.9, morblass -1.5 |
| seed 1001 | 48.1% | +3.4 | +1.1 | pax +1.2, lavax +1.1 |

Max |delta| with partner mending: 4.6pp (seed 1) and 1.5pp (seed 1001), nobody above 5.0pp. Verdict GO for partner mending at 500 pm (wispera +7.6 down to +1.1 on the set that failed). Note HOT alone gives wispera +5.0 on seed 1, on the line, so the wispera gap is mostly the rider itself there.

Flags stay false; flipping them is the owner-batched step with SIM_VERSION bump and golden re-record.

---
status: idea
added: 2026-11-14
priority: medium
---

# New abilities: heal over time (HoT) and damage over time (DoT)

Owner idea (2026-11-14): create new abilities, including HoT (heal over time) and DoT (damage over time).

- DoT examples by element: fire burn/ignite (ticks, may spread or be doused by water), water poison/rot or drowning drip, earth bleeding thorns or bramble, air bleed/static shock. Each needs a clear tick rate, duration, stacking rule (refresh vs stack, with a cap) and a cleanse interaction (see the existing cleanse system).
- HoT examples: a regrowth/spring/ember-warmth style heal that ticks for a few seconds, interruptible by damage or not (decide), usable on self and, in 2v2, on the tag partner.
- Fit the 24-hero roster and the melee/ranged split: DoT suits ranged zoners, HoT suits sustain melee, and every new ability needs a counter.
- Sim change (Arcade only, new SIM_VERSION, goldens and balance baselines re-recorded with a stated reason); deterministic integers and ticks only, no randomness outside seeded sfc32. Status icons and tick numbers must read without colour alone, with reduced-motion-safe FX (`status-fx-view`).
- Check the existing status-effect and Snag/root code first and reuse it; follow the add-ability skill. Queue behind other sim-changing work (only one sim agent at a time).

Status: core over-time shipped (withOverTime burning/venom/mending, ab55b06c, d9b11be5); remaining: more per-element DoT/HoT abilities for the 24 roster. (triaged 2026-11-27)

## Remaining (trimmed 2026-12-10)

Shipped (all dark, default false): burning rider on fire-blast (withOverTime), bleed (`BLEED_ENABLED`, rock-pellet), static (`STATIC_ENABLED`, static-mote), HoT rider on steal-health (`HOT_ENABLED`), tag-partner mending (`HOT_PARTNER_ENABLED`, 1f6b67dba), rider wiring tests. Measured 2026-12-10 (hot-dot-bleed-static-measure-slice): bleed NO-GO (1v1 rokcore +7.3pp, treenoc 39.1%), static NO-GO on 2v2 (zephra +13.6pp, pax +10.9pp, 8 seeds); milder static (1 dmg / 60 ticks) re-measured at 16 seeds: GO (2v2 zephra +4.1pp, pax +2.8pp; hot-dot-static-milder-measure-slice), flag still off. HoT measured (hot-dot-hot-measure-slice, re-measured at 24 seeds x 2 sets in hot-dot-hot-2v2-seeds-measure-slice): HOT_ENABLED alone GO (max wispera +3.7pp; the 8-seed umbrel result was noise), partner mending NO-GO (wispera +5.5 / +7.6pp). Left: retune bleed, retune partner mending for wispera, HoT abilities for sustain melee, hero opt-in, then the flag flips with SIM_VERSION bump and golden re-record.
- Milder bleed (duration 100 to 50) re-measured 2026-12-10 (hot-dot-bleed-milder-measure-slice): still NO-GO (rokcore +4.0pp, treenoc 38.9%); do not retune bleed again before the control (burning/venom) drift is addressed.
- Control drift split 2026-12-10 (overtime-control-drift-split-measure): burning alone causes the drift (lavax +11.4, ouroth +6.0, sindarosa +4.2 1v1; glimmaw +16.3, quarrak -7.6 2v2); venom alone max 4.4pp. Next retune target: burning (per fire ability, stack cap or damage).
- Burning retune measured 2026-12-10 (burning-rider-retune-measure): 1 dmg per pulse cuts lavax 1v1 +11.4 to +3.3 and glimmaw 2v2 +16.3 to +9.5, still NO-GO (glimmaw +9.5 over 5pp); stack cap 1 not yet measured.
- Progress (2026-12-10 follow-up, not yet measured): burning-rider retune still owes three runs: stack cap 1 (t2), a 1 dmg cap-2 mix, and a 16-seed flag-on 2v2 control. Source: [burning-rider-retune-measure](../done/burning-rider-retune-measure.md).
- Progress (2026-12-10, hot-partner-mending-wispera-retune): `PARTNER_MEND_PM = 500` (partner pulses heal half) re-measured 2v2, 24 seeds x 2 sets: partner mending now GO (wispera +4.6 / +1.1pp, max 4.6pp; HOT alone wispera +5.0 / +3.4). Flags still off. Source: [hot-partner-mending-wispera-retune](../done/hot-partner-mending-wispera-retune.md).
- Progress (2026-12-10, hot-dot-abilities-retune): burning stack cap 1 and cap 3 (current), flag on, 2v2 16 seeds: 5 to 6 races over 5pp each (ishimi +9.8 / +11.2, wispera -8.2 / -9.5); cap 2 / 1 HP not run; flag stays off. Source: [hot-dot-abilities-retune-nogo](../done/hot-dot-abilities-retune-nogo.md).
- Progress (2026-12-11, burning-1dmg-cap2-flagon-measure): burning 1 dmg per pulse + stack cap 2 vs a flag-on control, 2v2, 16 seeds x 2 sets, full roster: NO-GO by the 5 pp rule, one hero over (glimmaw -10.1 pp, 58.9 to 48.8, same sign in both sets), nobody rising; spread 16.6 pp to 12.7 pp; seed-set noise about 3 pp (estimate). Best mix so far; follow-up arm (milder amount or period so glimmaw lands near 52-55, plus 1v1) not run; flags stay off. Source: [burning-1dmg-cap2-flagon-measure](../done/burning-1dmg-cap2-flagon-measure.md).
Progress 2026-12-11 (hot-dot-stackcap1-measure): burning amount 1 / stack cap 1, flag-on, Arcade 2v2, 16 seeds, sets 1 and 2 (measurement). glimmaw: off 58.9, flag-on control 66.2, cap1 61.0; vs control only glimmaw reaches 5 pp (-5.3); vs off ishimi +7.0, hyalia +5.1, treenoc -5.0 (already moved in the control, other riders). Spread max-min: off 22.7, control 29.7, cap1 24.0 pp (sd 5.5 / 7.0 / 6.1). NO-GO by the strict 5 pp rule, glimmaw >= 50 passes (61.0); cap 1 lands between control and the cap 2 overshoot (48.8). Not run: 1v1, amount 2 cap 1 or a longer-period mix. Details: [ideas/done/hot-dot-stackcap1-measure.md](../done/hot-dot-stackcap1-measure.md). Flag stays dark.
Progress 2026-12-11 (hot-dot-glimmaw-mild-arm): flag-on 2v2, 16 seeds x 2 sets, same session: off glimmaw 47.3 (spread 12.4), ctl 58.9 (16.6), burning 1 dmg cap 3 52.9 (12.4), 2 dmg cap 1 48.7 (11.7), 1 dmg cap 2 48.8 (12.7). 1 dmg cap 3 hits the 52-55 target but glimmaw moves -6.0 vs ctl / +5.6 vs off: NO-GO by the strict 5 pp rule; no other hero at 5 pp. 1v1 not run; flag stays dark. Details: [ideas/done/hot-dot-glimmaw-mild-arm.md](../done/hot-dot-glimmaw-mild-arm.md).

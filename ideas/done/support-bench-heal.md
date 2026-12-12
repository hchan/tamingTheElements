---
status: done
added: 2026-11-28
priority: medium
---

# Support slice B: bench heal ability (sim)

Active hero casts an instant plus `mending` heal on the bench partner, per mille of partner max HP, clamped to `restCap`, halved above 70% HP, shared team support cooldown (about 400 ticks, estimate). Reuses over-time.ts. Needs slice A and the HoT work in hot-dot-abilities. Tests: clamp to restCap, refused in 1v1, venom scaling, tournament balance check. Sim: yes, SIM_VERSION bump, goldens and baselines re-recorded with reason.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).

## Slice done (support-bench-heal-slice, SIM_VERSION 142)

Elemental press plus `Cmd.down` with a living bench partner heals it: 250 per mille of max HP (halved above 70% HP, venom-scaled, clamped to `restCap`), mending with withOverTime, shared 400-tick support pool, SUPPORT_CAST_TICKS vulnerable cast; code in `src/core/sim/systems/arcade/bench-heal.ts`; emits `otPulse` (no new event kind).

## Remaining (trimmed 2026-12-10)

Shipped: the heal (support-bench-heal-slice, SIM 142), benched pulses clamp to `restCap`, balance verified (1v1 on baseline, 2v2 baseline re-recorded by support-2v2-baseline-refit), and the scripted AI heal built but parked off (`ARCADE_AI_BENCH_HEAL_ON` false, d056328f6) after a 2v2 NO-GO (8 heroes past 5.0pp). Gentler trigger done (bench-heal-ai-gentler-trigger: 300 per mille, 480 px, 2v2 16 seeds: 1 hero past 5.0pp, ouroth 5.1, umbrel +0.2; flag still off). Left: a final hero-aware retune before the AI flag goes on, HUD cue (audio chime shipped: bench-heal-cross-heal-chime; the tester-panel hint shipped: bench-heal-tester-hint), a dedicated key instead of the down chord (shipped: bench-heal-dedicated-key, BracketLeft; a pad row is still open), refusal feedback (shipped: bench-heal-refusal-notice, a text line from `supportReadyIn`/`benchHealState`).

Progress (bench-heal-ai-hero-aware-retune, 2026-12-10): NO-GO to flip `ARCADE_AI_BENCH_HEAL_ON`. Added `ARCADE_AI_BENCH_HEAL_SKIP` (empty, dark) and `ArcadeView.selfHero`. 2v2, 16 seeds, 2 seed sets (estimates, about +-3pp noise), flag on vs off, 4416 matches per run, stalemates 0-1, timeouts 0. Set A (seed 1): only ouroth +5.1; set B (seed 5000): abyssor -7.8, sindarosa -6.2, lavax +5.4 (curomo, pax within 5). The past-5pp heroes differ between sets (noise, not a hero effect). Skip set {ouroth, abyssor, sindarosa, lavax}: set A max abyssor -5.1 (was -1.1), set B abyssor -7.3 and pax +5.5, so skipping does not fix it. Skip list stays empty; the flag stays off. Only a larger seed count (64+) could separate signal from noise.

Progress (support-bench-heal-match-test, 2026-12-10): match-level test `arcade-bench-heal-match.test.ts` (2v2 Arcade, 200 ticks, flag passed through the `ArcadeTactics` 5th arg): flag on issues the bench-heal command and the benched partner ends with more HP than flag off, which issues none. Flag stays off, no src/core change.

Progress (bench-heal-ready-pip, 2026-12-10): HUD cue shipped: a heal plus on the bench chip, bright when ready, dim while cooling (see ../done/bench-heal-ready-pip.md). Remaining: a dedicated button, the hero-aware retune.

Progress (2026-12-10): AI flag measured at 64 seeds 2v2, GO (max move 2.8pp); see [bench-heal-ai-64seed-measure](../done/bench-heal-ai-64seed-measure.md).

Progress (support-bench-heal, 2026-12-11): `ARCADE_AI_BENCH_HEAL_ON` flipped to true after the 64-seed GO. No golden or baseline change, no SIM bump; the parked-off test now asserts on by default. Remaining: a dedicated button instead of the down chord.

Progress (bench-heal-pad-row, 2026-12-12): pad row shipped: `benchHeal` "Bench Heal", default button 17, Element + Down in the partner game only, rebindable in Settings, listed in the Help gamepad table. Nothing remains open.

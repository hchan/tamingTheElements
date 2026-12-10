---
status: idea
added: 2026-11-28
priority: medium
---

# Support slice B: bench heal ability (sim)

Active hero casts an instant plus `mending` heal on the bench partner, per mille of partner max HP, clamped to `restCap`, halved above 70% HP, shared team support cooldown (about 400 ticks, estimate). Reuses over-time.ts. Needs slice A and the HoT work in hot-dot-abilities. Tests: clamp to restCap, refused in 1v1, venom scaling, tournament balance check. Sim: yes, SIM_VERSION bump, goldens and baselines re-recorded with reason.

Parent: [backline-support-abilities](../done/backline-support-abilities.md) (design and findings there).

## Slice done (support-bench-heal-slice, SIM_VERSION 142)

Elemental press plus `Cmd.down` with a living bench partner heals it: 250 per mille of max HP (halved above 70% HP, venom-scaled, clamped to `restCap`), mending with withOverTime, shared 400-tick support pool, SUPPORT_CAST_TICKS vulnerable cast; code in `src/core/sim/systems/arcade/bench-heal.ts`; emits `otPulse` (no new event kind).

## Remaining (trimmed 2026-12-10)

Shipped: the heal (support-bench-heal-slice, SIM 142), benched pulses clamp to `restCap`, balance verified (1v1 on baseline, 2v2 baseline re-recorded by support-2v2-baseline-refit), and the scripted AI heal built but parked off (`ARCADE_AI_BENCH_HEAL_ON` false, d056328f6) after a 2v2 NO-GO (8 heroes past 5.0pp). Gentler trigger done (bench-heal-ai-gentler-trigger: 300 per mille, 480 px, 2v2 16 seeds: 1 hero past 5.0pp, ouroth 5.1, umbrel +0.2; flag still off). Left: a final hero-aware retune before the AI flag goes on, HUD cue (audio chime shipped: bench-heal-cross-heal-chime; the tester-panel hint shipped: bench-heal-tester-hint), a dedicated button instead of the down chord, refusal feedback (shipped: bench-heal-refusal-notice, a text line from `supportReadyIn`/`benchHealState`).

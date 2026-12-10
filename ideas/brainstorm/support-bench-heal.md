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

## Remaining

- Tournament balance check (numbers are estimates) and AI use of the heal.
- Mending pulses on the bench clamp to maxHp, not `restCap`.
- HUD/audio cue and a tester-panel hint for the heal; a dedicated button instead of the down chord.
- Refused heal leaves the elemental press buffered; no refusal feedback yet.

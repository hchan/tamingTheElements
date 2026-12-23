---
status: idea
added: 2026-11-13
priority: medium
sim: yes
---

# Echo slot 3: Resonance Chime (trap, air)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).

Triage 2026-12-23: everything except the flag flip shipped dark (dark sim [signature-slot3-echo-dark](../done/signature-slot3-echo-dark.md), painter, ring feed, ripple cue, AI plant and escape rules, Guide/Help text, retune sweeps in [echo-chime-retune-sweep-2026-12-12](../done/echo-chime-retune-sweep-2026-12-12.md)). Verified on main: `RESONANCE_CHIME_ENABLED = false` (src/core/data/arcade-traps.ts:252), `CHIME_DAMAGE = 14`, `CHIME_COOLDOWN_TICKS = 500`, SIM_VERSION 174.

## Remaining (sim yes)

- Original numbers (14 dmg, cd 500) measured NO-GO (Echo +6.2pp 1v1; [echo-resonance-chime-balance-measure](../done/echo-resonance-chime-balance-measure.md)). Best candidate from the headroom measure: damage 9, cooldown 700 (every hero under 5pp in 1v1 and 2v2; headroom thin, re-measure after the bump).
- Apply the chosen numbers, flip `RESONANCE_CHIME_ENABLED`, `ARCADE_AI_CHIME_ON` and `ARCADE_AI_CHIME_ESCAPE_ON` with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit), then re-measure.

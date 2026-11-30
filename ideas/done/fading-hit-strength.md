---
status: done
added: 2026-11-15
sim: yes (Fire Blast knockback/stun; goldens/balance) | size: small | blocked-by: balance work
---

# fading-hit-strength

Let a faded Fire Blast hit with lighter strength (less knockback and stun) at long range; needs balance work. Follow-up of [FUN-DESIGN 2.27](../../docs/FUN-DESIGN.md).

## Blocked: sim

Checked 2026-11-27 on main. Not done, and it needs a sim change, so it was not implemented here.

- Hit strength comes from `hitStrengthFor` and `HIT_STRENGTH` in `src/core/data/arcade.ts`, applied in `src/core/sim/systems/arcade/hit.ts` (`hitConfirmed` path, the knockback and stun lookups). Changing it by distance means a new per-hit rule in `src/core` and a `SIM_VERSION` bump with golden re-records.
- FUN-DESIGN 2.27 (Fire Blast falloff, SIM_VERSION 71) fades only the damage and the sprite. It says hit strength "stays heavy at every range", so the design needs an explicit owner call before the sim changes.
- Balance work is also needed (`docs/BALANCE.md`).
- Render-only part: none. The view already fades alpha and grows the box; there is no lighter-hit cue to add without the sim rule.

Next step (needs a decision): owner to reverse the 2.27 "stays heavy" note, then a sim work package with its own goldens.

Progress (2026-11-28, ideas hygiene): 7946ba172 only recorded the blocked note. Nothing shipped; needs owner decision then a sim WP.

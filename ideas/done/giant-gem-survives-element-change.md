---
status: done
added: 2026-12-30
priority: low
---

# Giant gem survives an arena element change

If the arena changes element while the Giant gem is active, the fire hero stays 50% bigger while the damage bonus, ring and HUD chip drop until the 12 s end. The fix belongs in `src/core/sim/systems/arcade/gem-effects.ts` or `src/core/sim/systems/arcade/terrain-layout.ts`. Deferred because a sim change would invalidate balance recordings running 2026-12-30.

## Finding (2026-12-30): real, player-visible, needs src/core

- Measured with a temporary Vitest probe (Brazgor takes Giant, then `castTerrain` to water and back): size 128 to 192 with hit scale 1700 on fire; on water the size stays 192 while the hit scale is 1000; on fire again it is 1700.
- Reachable in play: a weather cast of another element (`weather.ts` calls `castTerrain`) while Giant runs. The hero is drawn from the sim `h` (`character-view.ts`), so the player sees the big body; ring and HUD chip are gone.
- No fix outside `src/core`: the size is the sim hurtbox. Shrinking only the drawing would hide a 50% bigger target; keeping ring and chip up would advertise a damage bonus that is off.
- Smallest change (estimate): in the gem tick (`arcade/gems.ts`), call `endGemBuff` for a team with a grown fighter when the stage is not fire; about 3 lines plus a test. This forfeits the rest of the buff, also if fire returns. Shrinking and regrowing instead keeps it, but needs the grown hero remembered and a wall clamp on regrow (about 15-25 lines).
- Impact (estimate, goldens and baselines not run): SIM_VERSION 193 to 194, no state layout change. Hashes should change only for Arcade matches with a stage swap during Giant; check goldens and balance baselines for that.
- Recommendation: fix with the 3-line version once the balance recordings have finished.

## Outcome

Closed without a fix on 2026-12-30 (coordinator decision, delegated by the owner). It is rare, lasts at most 12 s, and fixing it changes the sim, which would need new balance baselines the day before the year-end wrap-up. Reopen with the 3-line change above if sim work resumes.

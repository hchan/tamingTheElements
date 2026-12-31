---
status: idea
added: 2026-12-30
priority: low
---

# Giant gem survives an arena element change

If the arena changes element while the Giant gem is active, the fire hero stays 50% bigger while the damage bonus, ring and HUD chip drop until the 12 s end. The fix belongs in `src/core/sim/systems/arcade/gem-effects.ts` or `src/core/sim/systems/arcade/terrain-layout.ts`. Deferred because a sim change would invalidate balance recordings running 2026-12-30.

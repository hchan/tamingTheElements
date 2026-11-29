---
status: done
added: 2026-11-28
---

# Crimson Fire cast cue

Crimson Fire's 80x40 hit box is wider than its see-through sprite (listed as a GAP in the ability-telegraph-coverage allowlist).
Added a view-only cast cue: `src/game/fx/crimson-fire-cue.ts` draws a dim red wedge over the box's reach with embers, wired in
`ability-aura-view.ts` through the same readyTick-rise read as the Chaos Orb cue (base 36). Reduced motion draws one still wedge.
The allowlist reason now names the cue and `CAST_CUE` pins the wiring. No src/core change.

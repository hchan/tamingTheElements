---
status: done
added: 2026-12-28
priority: medium
class: bug
---
# Hit flashes, pulses, embers and online corrections keep the same pace on every screen

Some view timers counted rendered frames, not time, so they ran four times faster on a 240 Hz screen and several times
slower on a slow computer: the hit flash and heavy-hit hold, the hit-stop jitter, the bench "ready" pulse, the menu
portal embers and the online correction blend.

## Outcome

All five now follow elapsed time, unchanged at 60 Hz. The hit flash also keeps its fade on a computer drawing as few as
8 frames a second.

Tests (each failed before the fix):
`src/game/views/character-view-beats.test.ts`,
`src/game/hud/hud-portraits.test.ts`,
`src/ui/screens/portal-fx.test.ts`,
`src/game/net/correction-smoother.test.ts`

Left as they are, on purpose: the step driver's cap of 5 ticks a frame (below 10 frames a second the fight slows down
rather than spiralling), the frame-counted polls that only refresh what is already on screen (low-health check, action
bar, saved preferences), and the effects that already take the frame delta or the view tick.

## Files

- `src/game/views/character-view.ts`
- `src/game/views/character-view-parts.ts`
- `src/game/views/character-view.test.ts`
- `src/game/views/character-view-beats.test.ts`
- `src/game/hud/hud-portraits.ts`
- `src/game/hud/hud-portraits.test.ts`
- `src/ui/screens/portal-fx.ts`
- `src/ui/screens/portal-fx.test.ts`
- `src/game/net/correction-smoother.ts`
- `src/game/net/correction-smoother.test.ts`
- `src/game/net/online-tuning.ts`
- `src/game/scenes/Arena.ts`
- `src/game/hud/fight-display-true.test.ts`
- `docs/ARCHITECTURE.md`

---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# Hoof Crash, trap rings, a latched leech, diagonal strikes, Stinging Filament and Abyss Flash are drawn nearer to where they can hit

Hunt for moves whose drawn area differs from the area the rules use: size, centre, facing, height, how long it stays
dangerous, a trap's trigger range against its ring, and shots against their hit boxes.

## Files

- `src/game/fx/ability-aura.ts`
- `src/game/fx/ability-aura.test.ts`
- `src/game/fx/ability-motion-view.ts`
- `src/game/fx/ability-motion-view.test.ts`
- `src/game/fx/trap-fx.ts`
- `src/game/fx/trap-fx.test.ts`
- `src/game/fx/trap-view.ts`
- `src/game/fx/trap-view.test.ts`
- `src/game/views/projectile-view.ts`
- `src/game/views/projectile-view.test.ts`
- `src/game/views/fx-draw-tweaks.ts`
- `src/game/views/fx-draw-tweaks.test.ts`
- `src/game/views/fx-draw-seam.test.ts`
- `tests/repo/trap-ring-reach-pins-sim.test.ts`

## Outcome

- Hoof Crash drew a ring up to 364 px wide for a 70 px hit box. It now peaks at about 80 px and lies over the fighters,
  so it stays visible. Test: `src/game/fx/ability-motion-view.test.ts`.
- Every trap drew a 104 px range ring. The ring now spans the trap's own reach (Gnarlroot 140, Resonance Chime second
  ring 156, none for a shell or a latched leech). Test: `src/game/fx/trap-view.test.ts`.
- A latched Brine Leech stayed drawn where it caught hold while it drained its host elsewhere. It is now drawn on the
  host's legs. Test: `src/game/fx/trap-view.test.ts`.
- Ice Shock and Strangling Branches were drawn 1.8 and 1.7 times too tall on diagonal strikes. Test:
  `src/game/views/projectile-view.test.ts`.
- Stinging Filament (110x10) was drawn 95 px tall, standing across its flight. The whip now lies along it, about 31 px
  thick. Test: `src/game/views/projectile-view.test.ts`.
- Abyss Flash was drawn about 25 px off its hit box. The view now cuts the art to the burst. Test:
  `src/game/views/fx-draw-seam.test.ts`.

Seen but left alone: shot hit boxes are not rotated for up, down or diagonal shots
(`src/core/sim/systems/projectile.ts`, outside this work). `public/assets/img/fx/abyssFlash.png` should be recut by the
art pipeline. The Gnarlroot whip animation reaches less than its ring. Small shots are still drawn larger than their hit
boxes on purpose (Cinder Spray 64 px on a 20 px box). Nothing was checked in a browser.

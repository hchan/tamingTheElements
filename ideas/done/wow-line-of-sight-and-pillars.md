---
status: done
added: 2026-11-12
---

# Line of sight and pillars

Source of the idea: World of Warcraft arena PvP. WoW arenas use pillars to break line of sight for casters and heal. Arena obstacles that block projectiles let a player hide, which is the core of the Earth terrain rule. Add stage layouts with pillars.

## Progress (2026-11-29, scout slice, non-sim)

Already exists (do not rebuild):
- Core: Earth-stage rock patches (`src/core/sim/systems/arcade/terrain.ts`, `terrain-layout.ts`; FUN-DESIGN 2.15). `rockStop` walls non-earth heroes, `shotBlocked` removes a non-earth projectile on a rock and emits `SimEventKind.projectileBlocked`. Earth heroes pass through and their shots are not blocked. `patchRects` exposes the rocks to observations.
- View: `terrain-props.ts` draws rocks as boulder/pillar/crystal props (natural, no buildings), `terrain-fx.ts` gives the "Rock blocks the shot" spark and line, `terrain-view*.ts`, `terrain-stage-layout.ts`.
- Audio cue for `projectileBlocked` is still a stub (`src/game/audio/arcade-cues.ts` line 142: "view work package (WP 32)").

Built in this slice: `src/game/fx/cover-line.ts` (+ test), a pure segment-vs-rect helper (`segmentCrossesRect`, `firstCover`) for cover hints. Not wired anywhere yet.

Remaining slices:
1. UI: "In cover" hint chip using `firstCover` between the two heroes and `patchRects` (view only, no sim).
2. Audio: real cue for `projectileBlocked` (replace the stub in arcade-cues.ts).
3. AI (core, sim claim): scripted AI uses cover (step behind a rock when the opponent's line is clear); needs balance run.
4. Sim: rocks on non-Earth stages or fixed pillar layouts per stage (core + goldens; owner decision, only natural terrain art).
5. Aimed non-straight shots (arcs) ignore cover: decide rule before slice 4.

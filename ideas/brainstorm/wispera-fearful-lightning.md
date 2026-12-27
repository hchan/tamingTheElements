---
status: idea
class: art
added: 2026-11-15
priority: medium
---

# Wispera: more fearful, with lightning

Owner, 2026-11-15: "wispera can be modified to be more fearful with lightning".

Wispera's original art (`war/WEB-INF/private/img/map/wisperaLarge.png`, tag `legacy-crafty-1.0`) is a blue light burst. First restore that original in game (see the originals-restore work). Then build this as a modification of the ORIGINAL burst, not a new character: keep the radiating blue core, add crackling storm lightning, a darker menacing glow and a stormier edge.

Gate: show original, restored and modified side by side in chat before shipping. Do not replace the original with a different creature (owner: originals beat my grim redesigns).

Related: [hero-rigs](../done/hero-rigs.md).

Note 2026-11-16: Wispera now uses the Refined 2 redraw (ideas/done/wispera-refined2-swap.md).

## Remaining

Open: show the side-by-side gate in chat, then flip `WISPERA_STORM_ENABLED` (rendering done: done/wispera-fearful-lightning-render.md).

## Triage 2026-12-10 (ideas-triage-close-14)

Left open (art-session owned): `WISPERA_STORM_ENABLED` is still false in src/game/fx/wispera-storm.ts and pinned false by wispera-storm.test.ts; the side-by-side gate has not been passed. Rendering shipped ([wispera-fearful-lightning-render](../done/wispera-fearful-lightning-render.md), [wispera-fearful-lightning-slice](../done/wispera-fearful-lightning-slice.md)).

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: `WISPERA_STORM_ENABLED` is still false (`src/game/fx/wispera-storm.ts:9`); the side-by-side gate has not been passed. Next slice: art session shows original, restored and modified side by side in chat, then flip the flag (one line plus its pin in wispera-storm.test.ts). Not a builder brief before the gate.

## Still owed (2026-12-27)

The owner asked for this, the code is built, and a player sees none of it: `WISPERA_STORM_ENABLED = false` in `src/game/fx/wispera-storm.ts`. The fight sheet (`public/assets/img/sheets/wispera.png`) shows a blue core with pale branches and no flicker; the large portrait already has lightning.

- Take a real-game screenshot with the flag on, show original, restored and modified side by side in chat, and get the art-director's approval. If it is rejected, close this idea.
- Change: set `WISPERA_STORM_ENABLED = true` and fix the stale "Nothing renders it yet" comment there. Drawing is already wired (`src/game/fx/wispera-storm-view.ts`, `placeStorm` in `src/game/views/character-view-parts.ts`).
- Test: update `src/game/fx/wispera-storm.test.ts` (pins the flag false) and `src/game/fx/wispera-storm-view.test.ts` (expects no storm by default) so both expect it on.

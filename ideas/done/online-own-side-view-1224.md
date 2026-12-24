---
status: done
added: 2026-12-24
priority: high
sim: no
size: S
class: bug
---

# online-own-side-view-1224

In an online match the player on side 1 is shown, and told, the wrong side's things: several view modules take team 0 to be
"me".

Goal: pass the local side (`localSide()` in `Arena.ts`) to the trap marks, the announcer and the other player-visible "team 0
is me" places. The default stays 0, so offline, replays and local two-player are unchanged.

Files: `src/game/fx/trap-life-pips.ts`, `src/game/fx/trap-view.ts`, `src/game/a11y/announcer.ts`,
`src/game/scenes/arena-feeds.ts`, plus what the audit of `src/game` finds.

Test: failing-first unit tests for the marks and the announcer with side 1 (side 0 unchanged).

Acceptance: side 1 sees its own trap marks and hears its own lines; side 0 output is unchanged.

## Outcome

The Arena publishes its side in the game registry; `src/game/platform/local-side.ts` reads it and mirrors team numbers,
per-team pairs and event payloads. With nothing published the side is 0.

Fixed: trap life marks and the swarm tag shape; "Foe" trap labels; all announcer lines; the match-end victory or defeat cue;
round banner lines, the final-seconds "Super ready" and the result card; the aim arrow; foe tint and marks on fighters; the
weather charge chip and "called" line; the patch buff badge and patch-entered line.

Still wrong for side 1, not fixed here (file cap; mostly screen-reader lines):
- `src/game/fx/defence-view.ts` and `src/game/fx/defence-fx.ts`: heal, charge, parry, guard-break and rooted lines.
- `src/game/hud/tag-view.ts`: the tag line ("X is in" against "The enemy tagged in").
- `src/game/app/touch-controls.ts`: action bar and weather charge of team 0 (phone work is parked).

Left alone, screen position (left and right bars): `hud-math`, `slim-hud`, `hud-life-row`, `hud-bar-rects`, `hud-portraits`,
`hud-combo`, `bars`, `meter-math`, `magic-orbs-view`, `stun-bar-geometry`, tag-fx bar positions, round-view cards and pips,
`round-parts`, `assist-indicator`, `life-label-fit`, the swap-notice anchor, the arena-pan midpoint, tag entry, the super view
slot side, and relative uses (`pose-frames`, `cc-view-painters`, `pop-lanes`).

Already side-aware: the Arena's action bar, clock, low-life watch, early-tag line and foe chips; swap feedback, cleanse feed,
arena input and the online end text. Not reachable online: tutorial lessons, tour wind-up, AI concede, training panel, board
modules, arcade results, arcade cues.

Tests: `src/game/platform/local-side.test.ts`, `src/game/a11y/announcer-side.test.ts`, and side-1 cases in the tests beside
`trap-life-pips`, `trap-view`, `aim-view`, `weather-view`, `terrain-view-frame`, `character-view`, `round-view` and
`arena-tick-pipeline`.

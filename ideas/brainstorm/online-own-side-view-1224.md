---
status: idea
added: 2026-12-24
priority: high
sim: no
size: S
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

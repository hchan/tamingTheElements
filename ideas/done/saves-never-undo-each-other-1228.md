---
status: done
class: bug
added: 2026-12-28
priority: high
size: small
sim: no
---
# Retry saving after a match keeps what was saved since, and one damaged save value no longer costs recent progress

## Goal

Settings, key bindings, Online ladder results, World Tour clears and objectives each load the whole save, change one part and write
all of it back. When two overlap (Settings open during a fight whose result is saved, or two results close together), the later
write may put back the older copy and lose the other change. Find out whether that happens, and fix it if it does.

## Files

- `src/game/app/flow-ctx.ts`
- `src/game/app/flow-results.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/flow-retry-save.dom.test.ts`
- `ideas/done/save-one-bad-field-1228.md`
- `src/game/platform/storage/repair-save.ts`
- `src/game/platform/storage/repair-save.test.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/idb-save-store.test.ts`
- `src/game/platform/storage/local-save-store.ts`
- `src/game/platform/storage/local-save-store.test.ts`
- `src/game/platform/storage/save-store.ts`
- `ideas/done/assist-banner-over-stun-1228.md`
- `docs/qa/assist-banner-over-stun-1228.png`
- `src/game/hud/stun-call-spot.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-view.test.ts`
- `src/game/fx/hyper-banner-view.ts`
- `src/game/fx/hyper-banner-view.test.ts`

## Progress

- DONE slice: one real fault, on the results screen's Retry saving; reproduced with a test, then fixed.

## Outcome

Test: `src/game/app/flow-retry-save.dom.test.ts`. On the old code a size picked in Settings between the failed save and the retry
went back (expected 1.6 to be 1).

The fault: when saving a match result failed, the results screen kept the whole save as it was at match end. If anything was then
saved (leave by a link, change Settings, come back with the browser's Back button) Retry saving wrote the old copy over it.
Settings, key bindings, a chapter advance, the Online rating or a World Tour clear could be lost. Retry now loads the save and adds
the match result to it, and writes nothing when the save cannot be read.

Every other caller, by reading the code (no queueing helper was added: nothing found needs one):

- Match end (`flow-screens.ts`, `flow-results.ts` first save): loads just before saving; nothing else writes while the battle is up.
- Settings: reloads on Save. It cannot be opened during a fight (it is a route, so opening it ends the battle screen).
- Key bindings: reloads for each change; two quick changes are written in order and each holds all the bindings so far.
- Objectives: writes the copy loaded when the screen opened, but no other writer runs while that screen is up.
- Online ladder: loads just before saving, once per match id, while only the online screen is up.
- World Tour clears: load just before saving; a second write of the same win is already handled by the pending note.
- Pending key bindings: start-up only, loads just before saving.
- Game master: dev and test builds only, and writes the editor text whole on purpose.
- New game: replaces the whole save on purpose.

Not proven:

- No browser run; the Back-button path is read from the router and tested by mounting the screens.
- "Cannot overlap" rests on a save taking far less time than a player needs to change screens; it was not measured.
- A reload that cut off both a key change and a World Tour win would finish both at start-up together. Not realistic, not changed.
- Tester panel buttons do not queue (cheat mode only). Two tabs are out of scope.

---
status: done
added: 2026-12-27
priority: medium
size: small
sim: no
---

# A returning player keeps their progress after an update and is told to reload when a fight file is gone

## Goal

Check what a player with a save, saved replays or an open tab meets after a redeploy that raises SIM_VERSION, and fix only real faults.

## Files

- `src/game/scenes/arena-lazy-views.ts`
- `src/game/scenes/arena-lazy-views-rejection.test.ts`
- `src/game/app/returning-player.dom.test.ts`

## Outcome

Deployed build checked: 4d190aaf01 (sim 183), read by sim 184.

| Case | What a player sees | Evidence | Changed |
|---|---|---|---|
| Save, key bindings, World Tour run, Board game, trophies, Survival best, Ladder rung, settings | All read back; with IndexedDB gone the mirror still loads. Survival runs are never stored, by design | Throwaway run of data written by the deployed code itself; `src/game/app/returning-player.dom.test.ts` keeps the main formats | Test added |
| Saved replay from an older version | The recent list says "older version"; Watch, file and paste say it cannot be played and name both versions | Same throwaway run; `src/game/app/replay-viewer-truth.dom.test.ts`, `src/game/app/replay-viewer-recent.dom.test.ts` | No |
| Tab open across a deploy, screen not yet loaded | A notice naming the screen and "Reload the page.", with a Reload button, back at the menu | `src/game/app/main.dom.test.ts`, `src/game/app/training.dom.test.ts` | No |
| Tab open across a deploy, fight code loaded but view files not | Before: the fight ran with traps, terrain, poses and more silently missing. Now: "Part of the game did not load. Reload the page to fix it." with a Reload button | `src/game/scenes/arena-lazy-views-rejection.test.ts` (fails on the old code) | Yes, `src/game/scenes/arena-lazy-views.ts` |
| Online, two versions | The older tab is told "Update needed, reload the page." with a Reload button; the two are never paired | `src/game/app/online-stale-build.test.ts`, `src/game/app/online-quick-stale-build.dom.test.ts` | No |
| Old shared replay link | Refused in words with both version numbers. Challenge share lines are plain text; the game offers no room link | Same throwaway run with a link made by the deployed code | No |

Not proven in a browser: that Reload fetches the new page from GitHub Pages, and how the notice looks during a fight.
The fix protects tabs opened on builds that include it; a tab on the currently deployed build keeps the old behaviour.
Not a fault today: a saved Board game is dropped as unreadable if a later change lowers a hero's health below a stored value.

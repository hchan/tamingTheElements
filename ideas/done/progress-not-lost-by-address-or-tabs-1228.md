---
status: done
added: 2026-12-28
priority: medium
size: S
sim: no
class: bug
---

# The new game address asks before replacing a save, and two tabs keep each other's results

## Goal

Two known ways a player can lose saved progress: opening `#newGame` directly replaces the save without asking, and two tabs
that save at about the same time drop one of the two results.

## Outcome

- `#newGame` asks "Start a new save?" (Cancel focused) whenever a save has been written or cannot be read. Declining goes to
  the main menu in place of the address. With no save it goes straight in. The menu has had no New Game button since the menu
  collapse, so there was no earlier question to reuse; the dialog is the one Settings uses.
- `SaveStore.save` takes an optional `rebase`: the change is made again over the save as stored, inside the write transaction.
  Used by fight results (and Retry saving), World Tour clears, the Online rating, Begin next chapter, Settings and key bindings.
- Already safe: match history (one transaction per write) and the localStorage records (read and written with no await).
- Start-over, the dev editor, the tester panel and the new save itself replace the save on purpose.
- Tests: `src/game/app/new-game-asks.dom.test.ts`, `src/game/app/two-tabs-both-kept.dom.test.ts` (real IndexedDB store over
  fake-indexeddb). Not tried in two real browser tabs.

## Files

- `src/game/app/flow-screens.ts`
- `src/game/app/flow-results.ts`
- `src/game/app/tour-clears.ts`
- `src/game/app/online-ladder.ts`
- `src/game/platform/storage/save-store.ts`
- `src/game/platform/storage/idb-save-store.ts`
- `src/game/platform/storage/local-save-store.ts`
- `src/game/platform/storage/create-save-store.ts`
- `src/game/platform/storage/pending-bindings.ts`
- `src/game/platform/tester/session.ts`
- `src/ui/screens/objectives.ts`
- `src/ui/screens/settings.ts`
- `src/ui/screens/key-bindings.ts`
- `src/game/app/new-game-asks.dom.test.ts`
- `src/game/app/two-tabs-both-kept.dom.test.ts`
- `src/game/app/flow-screens.dom.test.ts`
- `src/game/app/arcade-setup.ts`
- `src/game/replay/playtest-recorder.ts`
- `src/game/scenes/Arena.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/scenes/replay-as-played.dom.test.ts`
- `ideas/done/team-replays-match-the-fight-1228.md`
- `src/game/app/two-peer-all-heroes.test.ts`
- `ideas/done/online-sides-stay-in-step-1228.md`
- `src/game/app/training-frame-data.ts`
- `src/game/app/training-frame-data.test.ts`
- `src/game/app/training-panel-view.dom.test.ts`
- `src/game/app/training-assist-row-sim.test.ts`
- `src/ui/screens/roster-hero-info.ts`
- `src/ui/screens/roster-render.ts`
- `src/ui/screens/roster-tile-speed.test.ts`
- `ideas/done/shown-move-numbers-match-1228.md`
- `src/game/app/daily-best-line.ts`
- `src/game/app/ladder-whole-climb-1228.dom.test.ts`
- `src/game/app/tour-challenges.ts`
- `src/game/app/tour.ts`
- `src/game/platform/climb-record.test.ts`
- `src/game/platform/climb-record.ts`
- `src/game/platform/daily-challenge-record.ts`
- `ideas/done/whole-ladder-climb-1228.md`
- `src/game/views/assist-stage.ts`
- `src/game/views/assist-stage.test.ts`
- `ideas/done/tags-and-assists-any-moment-1228.md`
- `src/game/fx/gem-view.ts`
- `src/game/fx/gem-view.test.ts`
- `src/game/fx/gem-giant-ring-view.ts`
- `src/game/fx/gem-giant-ring-view.test.ts`
- `src/game/hud/status-icons.ts`
- `src/game/hud/gem-buff-chip.test.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-view.test.ts`
- `src/game/scenes/arena-feeds.ts`
- `src/game/scenes/arena-feeds.test.ts`
- `ideas/done/what-a-tagged-hero-leaves-1228.md`


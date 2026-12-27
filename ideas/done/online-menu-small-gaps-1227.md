---
status: done
added: 2026-12-27
priority: medium
---

# Small Online and menu faults: a pick screen that can hang, lost keyboard focus, unread messages

## Problem

Found in the 2026-12-27 audit of old branches and the Online link check. Each is something a player can meet:

1. If one player's link dies on the pick screen without the relay noticing, the other waits on "Waiting for your opponent to choose..." with only Cancel as a way out.
2. Keyboard focus is lost when "Show open games" removes itself.
3. The results banner may not be read out by a screen reader.
4. The replay list does not skip malformed records.
5. A second "forget guest" message is not read out again.
6. The health colour is not clamped for values outside 0 to 1.
7. Play-once pruning may drop a mark that is still needed.

## Files

- `src/game/app/online-pick-wait.ts`, `src/game/app/online-quick.ts`, `src/game/app/online-quick-live.ts`
- `src/game/app/online-quick-model.ts`, `src/game/app/online-quick-view.ts`, `docs/ONLINE-CLIENT.md`
- `src/ui/`, `src/game/platform/storage/`
- `src/game/net/play-once.ts`, `src/game/hud/` (health colour, checked and not changed)

## Test

One failing-first unit or DOM test for each fault that is real.

## Acceptance

Each item is fixed with a test that fails without the fix, or closed with the reason it is not real.

## Outcome (2026-12-27)

Items 1 to 5 were real and are fixed; each test below failed before its fix.

1. Pick screen: after 60 s the screen says the opponent may have gone and adds "Find a new opponent" (`src/game/app/online-pick-wait.ts`).
   Nothing ends by itself, so a slow opponent still plays. Test: `src/game/app/online-pick-wait.dom.test.ts`.
2. "Show open games" now passes keyboard focus to Find, or to Back. Test: `src/game/app/online-quick-live.dom.test.ts`.
3. The results banner is put in the page empty and filled a moment later (`announceLater` in `src/ui/dom.ts`). Test:
   `src/ui/screens/results.dom.test.ts`.
4. The replay list leaves out malformed records. Test: `src/game/platform/storage/replay-store.test.ts`.
5. "Forget online guest" is emptied and filled again on each press. Test: `src/ui/screens/settings-online.dom.test.ts`.
6. Not real: the only caller of the health colour (`src/game/hud/bars.ts`) passes a fraction already clamped to 0..1.
7. Not real: a mark is kept for 16 ticks and one update spans at most `ROLLBACK_WINDOW + 1` (9), so no mark still needed is dropped.

Not verified: no browser run or screenshot, and no real screen reader.

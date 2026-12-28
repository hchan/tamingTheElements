---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Fight keys never press a button by accident, slow pages say they are loading, and the Board, two-player fights and shared replays work as they read

## Findings

From reading the fight input, the Tab wrap and the pause dialog (to be proven by dom tests):

- A bare Tab in a live fight is Run, but the Tab wrap also moves focus to the first button, so the next Space or Enter attack
  presses it (full screen, a Training row, Skip practice, the Online match menu).
- With any button focused in a fight, Space and Enter press it and also make the hero act.
- After pause and resume in a local fight, focus went back to the button that had it, so the next attack paused again.
- Online: the match menu icon kept focus when closed with a key, so the next attack press opened the menu again.

## Files

- src/game/input/keyboard-agent.ts
- src/ui/tab-wrap.ts
- src/game/a11y/pause-dialog.ts
- src/game/app/online-quick-view.ts
- src/game/app/fight-keyboard-focus.dom.test.ts
- docs/ACCESSIBILITY.md
- `src/game/app/join-in-screen.ts`
- `src/ui/screens/loading-page.ts`
- `src/ui/screens/loading-page.dom.test.ts`
- `src/ui/screens/guide-lazy.ts`
- `src/ui/screens/guide-lazy.dom.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/main.ts`
- `src/game/app/training.ts`
- `src/game/app/training-slow-load.dom.test.ts`
- `src/game/boot/game-guard.ts`
- `src/game/boot/game-guard.dom.test.ts`
- `ideas/done/slow-downloads-1228.md`
- `src/core/board/board-ai.ts`
- `src/game/app/board-ai-turn.ts`
- `src/core/board/board-ai-hard.test.ts`
- `ideas/done/board-hard-moves-stronger.md`
- `src/game/app/board-ai-turn.test.ts`
- `src/game/app/chosen-level-reaches-every-hero.test.ts`
- `ideas/done/chosen-difficulty-is-used-1228.md`
- `src/game/app/board-controller.ts`
- `src/game/app/board-frame.ts`
- `src/game/app/board-keys.ts`
- `src/game/app/board-lines.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-scene-testkit.ts`
- `src/game/scenes/board-scene-keyboard.dom.test.ts`
- `src/game/scenes/board-scene.dom.test.ts`
- `src/game/scenes/board-scene-end.dom.test.ts`
- `ideas/done/board-keyboard-only-1228.md`
- `src/game/app/replay-share.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-share.test.ts`
- `src/game/app/replay-viewer-recent.dom.test.ts`
- `ideas/done/copy-share-import-tell-the-truth-1228.md`
- `src/game/app/join-in-keys.ts`
- `src/ui/screens/roster-view.ts`
- `src/game/app/first-run-hint.ts`
- `ideas/done/two-players-one-computer-1228.md`
- `ideas/done/fight-focus-join-in-and-training-tab-1228.md`

## Outcome

A bare Tab that runs no longer moves focus. Space and Enter on a focused fight control press it and do not attack. Resume in
a local fight leaves the keys with the fight, and so does closing the Online match menu. Test:
`src/game/app/fight-keyboard-focus.dom.test.ts` (seen failing without each fix). Not run in a real browser. Follow-up:
`fight-focus-join-in-and-training-tab-1228`.

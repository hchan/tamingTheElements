---
status: done
added: 2026-12-28
priority: medium
class: bug
---
# Browser shortcuts and stray mouse buttons no longer move, pause or skip anything in the game

Hunt on desktop for faults from the mouse and from the browser's or system's own shortcuts.

## Findings (read from the code)

- A key pressed with Alt or Command moves the hero; Ctrl+Shift+P or Cmd+Shift+P pauses.
- The Board takes keys with Ctrl, Cmd or Alt (Cmd+Backspace asks to give up), and a letter let go while Cmd is down stays held on a Mac.
- Arrows and Space are not kept from the page during a fight.
- Right and middle clicks press the action bar's slots and the story's Skip; a right click on a slot opens the browser menu over the fight.
- Cmd, Ctrl, Alt and screenshot chords advance the story; Ctrl+J opens the join-in picker.

## Outcome

- In a fight, a key pressed with Alt or Command is not a game press, Shift+P and Ctrl+M act only without the other
  modifiers, and a Command release the page never saw no longer leaves the keys dead. Bound arrows and Space on the
  page or canvas do not scroll it. Tests: `src/game/input/keyboard-shortcuts.dom.test.ts`
- The Board ignores Ctrl, Command and Alt chords and drops held keys when Command is let go. Test:
  `src/game/scenes/board-scene-keyboard.dom.test.ts`
- Only the left button presses an action slot or the story's Skip, and a right click on a slot opens no menu. Tests:
  `src/game/hud/action-bar-view.test.ts`, `src/game/app/touch-controls.dom.test.ts`, `src/game/scenes/cinematic-pad.dom.test.ts`
- Shortcuts, screenshot keys and lone modifiers no longer move the story on. Test: `src/game/cinematics/keys.test.ts`
- Ctrl+J and Command+J open no join-in picker, and Training's "Keys held" empties on a Command release. Tests:
  `src/game/app/join-in-screen.dom.test.ts`, `src/game/app/training.dom.test.ts`
- Not checked in a real browser or on a Mac. Left over: `ideas/brainstorm/browser-shortcuts-dismiss-first-fight-card-1228.md`

## Files

- `ideas/done/mouse-and-browser-keys-in-fights-1228.md`
- `ideas/brainstorm/browser-shortcuts-dismiss-first-fight-card-1228.md`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-screen.dom.test.ts`
- `src/game/app/touch-controls.ts`
- `src/game/app/touch-controls.dom.test.ts`
- `src/game/app/training.ts`
- `src/game/app/training.dom.test.ts`
- `src/game/cinematics/keys.ts`
- `src/game/cinematics/keys.test.ts`
- `src/game/hud/action-bar-view.ts`
- `src/game/hud/action-bar-view.test.ts`
- `src/game/input/key-map.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/input/keyboard-shortcuts.dom.test.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/board-scene-keyboard.dom.test.ts`
- `src/game/scenes/board-scene-testkit.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts`

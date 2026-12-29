---
status: done
added: 2026-12-29
priority: medium
size: S
sim: no
class: bug
---
# A held key stays down when its release never arrives

## Goal

Check every place that remembers a held key for a release that is lost or kept from it: macOS Command, window blur, tab
switch, browser menu, focus moving to a chat box, dialog or button.

## Outcome

Already covered in fights (single player, two local players, online): Command release, window blur, hidden tab, an opened
browser menu, the pause dialog; the chat dock passes key releases on. Three gaps fixed, with tests seen failing first:
`src/game/app/held-keys-lost-keyup.dom.test.ts` and `src/game/scenes/board-lost-keyup.dom.test.ts`.

- A focused action bar button stopped the release of an Enter or Space it never pressed, so one held in the fight stayed
  down.
- The World Tour board dropped held keys on window blur and Command release only, not on a browser menu or a tab hidden
  with no blur.
- Training's "Keys held" kept a key after a browser menu opened.

Left as it is (nothing stays down in the fight): after a release lost while an action bar button holds an action, the
button's next press is ignored once.

No browser run.

## Files

- `ideas/done/stuck-held-keys-1229.md`
- `src/game/app/touch-controls.ts`
- `src/game/app/training.ts`
- `src/game/app/board-held.ts`
- `src/game/scenes/Board.ts`
- `src/game/app/held-keys-lost-keyup.dom.test.ts`
- `src/game/scenes/board-lost-keyup.dom.test.ts`
- `docs/qa-regressions/2026-12-29-held-keys-stay-down.md`
- `docs/QA-REGRESSIONS.md`

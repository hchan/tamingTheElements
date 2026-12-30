---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Result cards are silent to a screen reader

## Goal

World Tour result and stage cards and the Versus result card read what happened when their button takes the focus.

## Files

src/game/app/settle-presses.ts, src/game/app/tour-bonus.ts, src/game/app/arcade-versus.ts, src/game/app/tour-result-read.dom.test.ts, src/game/app/arcade-versus-result-settle.dom.test.ts

## Outcome

The focused button is described (aria-describedby) by the card heading and result lines. Test: `src/game/app/tour-result-read.dom.test.ts`.

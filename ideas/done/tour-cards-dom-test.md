---
status: done
sim: no
size: S
added: 2026-11-30
---

# Tour cards DOM test

`src/game/app/tour-cards.ts` has 8 pure card builders (stage, splash, victory, over, lost, resume, bonus result, pick) with no test of their own. Add `src/game/app/tour-cards.dom.test.ts`: each builder renders its text and its buttons fire their callbacks.

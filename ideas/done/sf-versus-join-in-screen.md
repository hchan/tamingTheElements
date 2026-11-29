---
status: done
added: 2026-11-28
---

# sf-versus-join-in-screen

Wire `src/game/app/join-in-model.ts` into the Versus battle: a join key during a fight against the AI, a hero pick overlay, then swap the AI side to a human (`ArcadePick.local`) at a safe tick. Needs a decision on restart versus live swap (a live swap touches src/core input sources). Start with the screen and a restart-with-same-seed option.

---
status: done
added: 2026-12-27
priority: high
class: bug
---
# Second evening rehearsal: Online rematch and leaving, Change fighters, Give up, a ready Super

The first rehearsal (first-evening-rehearsal-1227) did not reach these paths. Play them as the owner would in a real browser
before tonight: Online host, join, a short fight, the result on both sides, Play again from both and from one, one side leaving
in mid-fight and on the result, "Find a new opponent"; Versus "Change fighters", Rematch and Give up; a ready Super. Look at
every picture at 1280x720, fix what is broken or confusing with a failing test, and record the rest.

## Outcome

Played on the PC with two browser contexts over the in-repo relay. Four faults fixed, each with a test.

- Escape in a live online fight left the match; it now opens and closes the match menu (`src/game/app/online-quick-view.dom.test.ts`).
- Play again that found no rematch started a new search without saying why (`src/game/app/online-quick-rematch.dom.test.ts`).
- The one-line first-fight tip named the Snag key twice for a hero with its own Snag box (`src/game/app/first-run-hint-card.dom.test.ts`).
- Back was below the fold at 1280x720 with the open games list shown (`src/game/app/online-lobby-wrap.dom.test.ts` and
  `tests/e2e/online-lobby-live.spec.ts`, long gate).

Change fighters keeps the picks, Rematch keeps the heroes, Give up asks first, and a ready Super glows gold, casts and empties.
Seen once and not reproduced: after the asker's offer had timed out, the other side still read "Your opponent wants to play again."
Its Play again led to a new match. The one-sided case showed "Your opponent left." as expected.
Not checked: the live relay, gamepad, two players on one screen.

## Files

- ideas/done/second-evening-rehearsal-1227.md
- src/game/app/first-run-hint-card.dom.test.ts
- src/game/app/first-run-hint.ts
- src/game/app/online-lobby-wrap.dom.test.ts
- src/game/app/online-quick-flow.test.ts
- src/game/app/online-quick-flow.ts
- src/game/app/online-quick-rematch.dom.test.ts
- src/game/app/online-quick-rematch.ts
- src/game/app/online-quick-view.dom.test.ts
- src/game/app/online-quick-view.ts
- src/game/app/online-quick.ts
- src/game/app/online-rematch.ts
- src/ui/styles/online-lobby.css
- tests/e2e/online-lobby-live.spec.ts

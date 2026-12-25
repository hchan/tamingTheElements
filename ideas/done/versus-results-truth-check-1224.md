---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# Versus setup and results truth check

Check that the Versus setup, team select and match results say and offer only what the game does, and fix what does not
on the screen side. Fixes get a unit or dom test seen failing first.

## Outcome (2026-12-24)

33 claims checked, 6 wrong. Five fixes, each with a test seen failing first in
`src/game/app/arcade-versus-truth.dom.test.ts`:

- A suggested partner could repeat a hero already in the team, and the match then swapped it for another.
- The hero rows and hero panel showed Life without the handicap.
- With a saved Board game the tickbox still promised random heroes and the chosen AI level, though the save resumes.
- After a two-player match, "Change fighters" lost the AI level and handicap chosen against the computer.
- Nothing said the computer draws its own partners in a tag team (only its starter is shown).

Shown in a real browser (PC, throwaway spec, not committed): `.scratch/shots/01-team-2v2-you-up.png`,
`.scratch/shots/02-team-3v3-you-up.png`, `.scratch/shots/02b-team-hint.png`,
`.scratch/shots/03-results-two-players.png`, `.scratch/shots/04-after-two-players.png`,
`.scratch/shots/05-results-real-match.png`, `.scratch/shots/06-board-saved-game.png`, `.scratch/shots/07-replay.png`.

Seen, not changed:

- There is no "Watch again" button on any results screen; "Download replay" (when recording) is the only route, and the
  downloaded file plays in the Replay Viewer.
- Versus results show no times, damage, records or daily result (none are promised).
- The knockout art can show for a loser who was not knocked out (time-out, give up); it lives in `src/game/fx`.
- A tag-team Rematch draws new computer partners.
- An imported replay with an absurd `lifePm` is not refused: `checkRoster` in `src/core/replay/validate.ts` does not look
  at it. 1e9 loads at full life, 0 and -5 load at 1, a string or object loads with NaN life.
- The computer can stand still for a whole match: Pax against an idle Sindarosa (seed 7, Fire arena) never attacks and
  loses on time. In 24 headless matches per AI level, an idle player was never knocked out in 2 to 5 (`src/core` AI).

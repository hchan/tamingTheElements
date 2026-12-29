---
status: done
added: 2026-12-28
priority: medium
sim: no
class: qa
---
# Mirror fights tell the two sides apart by team or entity, and no player-visible mix-up was found.

## Files
`src/game/a11y/announcer.ts`
`src/game/app/arcade-results-view.ts`
`src/ui/screens/arcade-versus-results.ts`
`src/game/app/vs-montage-wire.ts`

## Outcome
No real bug found, so there is no code change and no new test (class is qa, not bug). This was a read of the code, not a played
mirror fight: no screenshot and no sim run.

- Keyed by side or entity: spoken reports, cast and ready sounds, event de-duplication, round and result tallies, tag lines, status
  and aura effects, trap labels and pips, action bar ready state, result art and KO stills.
- One hero cannot be taken twice on the Board (`legalPicks`), and the team pickers give a team distinct heroes.
- Tour VS card already says "You:" and "Opponent:".
- Left as is: the Versus result cards and the Versus loading card show the same name twice in a mirror. Position, card size, the
  ribbon and the summary line ("Lavax against the AI's Lavax") say which is which.
- Not proven: the hero cut-in waits by texture, so a second same-hero cut-in could drop while the first texture loads.

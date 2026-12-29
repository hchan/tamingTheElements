---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# The screens agree with the SIM 192 rules

## Goal

Team health shown at a time over cannot contradict the winner or differ for a draw (normal rounds and sudden death); the
Run and Snag descriptions say what the sim does.

## Progress

- 2026-12-29: started.

## Outcome

- The round card and its spoken line take team health from the sim's own `teamHpPm` (and, in sudden death, the life each
  hero started it with); a decimal is shown only where two different scores would read the same. Tests:
  `src/game/app/time-over-card-real-fight.dom.test.ts`, `src/game/hud/round-result.test.ts`.
- The Snag lines and the SNAGGED card list Run; the Run descriptions say the stun break needs Run ready and no root. Test:
  `tests/repo/help-words-match-rules.test.ts`.
- No sim change, no re-record. Merges together with SIM 192, not before. No browser run.

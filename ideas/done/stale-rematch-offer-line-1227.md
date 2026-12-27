---
status: done
added: 2026-12-27
priority: low
size: small
class: bug
sim: no
---
# "Your opponent wants to play again." can stay up after the offer has expired

Seen once in the second evening rehearsal (second-evening-rehearsal-1227): the asker's offer timed out, the other result
screen still showed the offer line. Pressing Play again there still found a match.

A way it happens: the relay accepts a withdraw or a leave only inside its 60 s rematch window. Play again pressed more than
45 s after the match ended puts the 15 s timeout past the window, so the relay tells the other side nothing. The client
lets a received offer lapse shortly after the offerer's own timeout.

## Files

- docs/ONLINE-PROTOCOL.md
- ideas/done/stale-rematch-offer-line-1227.md
- src/game/app/online-quick-rematch-lapse.dom.test.ts
- src/game/app/online-rematch.test.ts
- src/game/app/online-rematch.ts
- src/testing/net/relay-core-service.ts

## Outcome

Reproduced over the real relay core with a fake clock. Play again pressed 50 s after the end leaves the other side with the
offer line for good. A received offer now lapses 18 s after its notice and the line reads "Your opponent left."; Play again
then searches the queue. Test: `src/game/app/online-quick-rematch-lapse.dom.test.ts`, with the reducer case in
`src/game/app/online-rematch.test.ts`.

Not proven that this is what happened in the rehearsal. Inside the window, the order of the withdraw and the queue join is
not a cause: the other side is told either way. The relay is unchanged: it could also send the notice for a withdraw or a
leave after the window when an offer stands.

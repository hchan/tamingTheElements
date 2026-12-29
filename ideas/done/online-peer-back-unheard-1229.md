---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# Online forgets that the opponent is away once their input arrives again

If both links dropped mid fight and overlapped, the service sent the opponent's "back" notice to our dead socket and sent
nothing after our rejoin. For the rest of the match we held them as away: a later standstill had no words, leaving did not
record a loss although the other device recorded a win, and match chat was told nobody was there. If they were still away
after our rejoin, the line naming them was also cleared.

## Outcome

After a rejoin with the opponent marked away, the next packet from them clears the mark; until then their line stays up.
Test: `src/game/app/online-both-cut.dom.test.ts` (both cases failed before the fix). Screen code only, no sim or protocol change.

Not covered: the same overlap on the hero pick; no hosted relay or browser run. The loss record and chat effects were read
from the code, not tested separately.

## Files

- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-both-cut.dom.test.ts`

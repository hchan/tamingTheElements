---
status: done
priority: medium
added: 2026-12-24
class: bug
---

# The computer cleanses its partner when it means to cleanse itself

## Problem
In 2v2, Down + Cleanse is the partner Cleanse. The AI pressed Cleanse for its own debuff without letting go of Down (a walk or the bench heal), so the cast went to the partner. Measured 2026-12-24 (2v2, Orbs on, 276 fights with Treenoc leading): 2.12 partner casts a match for its team, 2.09 of them cleared nothing, and the caster had a debuff of its own in all 2.12.

## Fix
With a partner, the press lets go of Down for that tick and the bench heal waits. 1v1 is unchanged.

## Test
`src/core/agents/scripted-ai/arcade-smarter.test.ts` ("the Cleanse press lets go of Down").

## Outcome
- Pinned by `src/core/agents/scripted-ai/arcade-smarter.test.ts`, which fails on the old code.
- Live at SIM_VERSION 180. Goldens re-recorded: only `arcade-roster24-b2` and `-b3` change in content.
- 2v2 balance with Orbs off, 64 seeds, 17,664 matches a side: no hero moves more than 3.6 pp (Morblass, down); limit 5.0.
- `arcade-2v2-baseline.json` re-recorded (2,208 matches). In that small sample Lavax (-7.1) and Vortigal (+6.0) pass 5 pp; the 64-seed runs put them at +1.3 and -0.1, so it is noise.
- Orbs stay off. With Orbs on this fix brings Lavax back in range, and Pax (-5.1) is the one hero over the limit; that go-live is decided in magic-measure-golive-1224.

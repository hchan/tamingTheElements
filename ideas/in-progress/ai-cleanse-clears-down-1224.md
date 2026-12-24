---
status: in-progress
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

## Still to do
- 2v2 balance, 64 seeds, Orbs off and on (limit for Orbs: no hero moves more than 5.0 pp).
- Re-record the 2v2 baseline; goldens only if they move. Lands after tour-hero-blocks-74s-1224.

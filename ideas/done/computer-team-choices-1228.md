---
status: done
added: 2026-12-28
priority: medium
sim: yes
class: bug
---
# The computer calls its partner only when the partner will aim at the foe, and does not press Tag while the partner is out.

## Files
`src/core/agents/scripted-ai/arcade-assist-call.ts`
`src/core/agents/scripted-ai/arcade.ts`
`src/core/agents/scripted-ai/arcade-assist-aim.test.ts`
`src/core/agents/scripted-ai/arcade-tag-assisting.test.ts`

## Outcome
Fixed in SIM_VERSION 191, Arcade only. Tests: `src/core/agents/scripted-ai/arcade-assist-aim.test.ts` and
`src/core/agents/scripted-ai/arcade-tag-assisting.test.ts`.

Before the fix, in 41 computer-against-computer fights on Normal and Hard:

- 188 of 436 assist calls left the partner aimed off the foe's direction (40 of 41 fights), 75 of them by 90 degrees or
  more. The partner copies the caller's aim, so a call made while holding a retreat diagonal cast that way.
- The computer pressed Tag while its own partner was on screen, which the sim refuses (427 ticks, at least 16 fights).

The fights were not re-run with the fixes, so there is no after count and no win-rate comparison.

Seen as sensible: no tag into a weaker hero (0 of 478 tags), assists called in every fight, nearly every Normal or Hard team
spends its Super, gems are taken.

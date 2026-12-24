---
status: idea
priority: low
added: 2026-12-23
---

# Assist golden script: reach an assist ended by a hit from inputs alone

## Problem

tools/gen/arcade-assist.ts cannot make the assistant take a hit. Auto-face puts the assistant behind the caller, opposite the foe, and shots and melee hit the active hero first; the caller cannot walk past its own assistant (bodies block, dash covers about 118 px). Sweeps of foe shot or strike tick against caller dash tick and direction (Fiara and Nykra) found no `assistEnded` with reason hit.

## Proposed fix

Try a foe that dashes past the caller (dash ticks 2..7 are invulnerable), a foe with a hitscan or piercing move, or a Hyalia or 3v3 layout. Add the hit case to the script and a test assertion (AssistEnd.hit).

## Test

tests/repo/arcade-assist-script.test.ts: expect run.ended to contain AssistEnd.hit.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: filed today by assist-golden-script-1223 (09ed3ff98, merged 6755efc64); the hit case is still not reached and nothing on main since changes that. Next slice unchanged: try a dashing foe, a hitscan/piercing foe, or a Hyalia/3v3 layout in `tools/gen/arcade-assist.ts`.

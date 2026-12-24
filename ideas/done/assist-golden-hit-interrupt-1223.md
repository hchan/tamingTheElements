---
status: done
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

## Outcome

Reached from inputs alone, no src/core change: p2 walks up to p1 (left, ticks 80-140), p1 calls the assist at tick 150 and steps up for 8 ticks (the assistant stays at the call position), p2's close strike at tick 158 misses the caller (out of the strike's y band) and meets the assistant: `assistEnded` reason hit. The earlier sweeps failed because the foe never came close enough: its shot starts far away and flies away or into the caller. Script: tools/gen/arcade-assist.ts; test: tests/repo/arcade-assist-script.test.ts ('a foe strike that misses the caller ends an assist by hitting the assistant'). No fixture exists (the script is not registered in record-golden.ts), so nothing was re-recorded.

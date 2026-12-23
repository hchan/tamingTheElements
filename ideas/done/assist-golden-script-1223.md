---
status: done
priority: low
added: 2026-12-23
---

# Scripted assist scenario generator for the future S17a assist golden (not registered)

## Problem

The assist ships dark (yAssist, ASSIST_ENABLED=false) and its golden (S17a) needs a hand-authored 2v2 input script.

## Proposed fix

tools/gen/arcade-assist.ts builds the script (assist call that runs out, a tag press inside the window, a later tag, a third call under fire). Not registered in record-golden.ts; no fixture written.

## Test

tests/repo/arcade-assist-script.test.ts.

## Outcome

Done: tools/gen/arcade-assist.ts plus tests/repo/arcade-assist-script.test.ts (assist phase goes non-none, two runs give the same hash, the stripped script never calls). The hit-interrupt case was not reached, see assist-golden-hit-interrupt-1223.

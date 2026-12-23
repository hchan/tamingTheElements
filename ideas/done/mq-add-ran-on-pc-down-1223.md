---
status: done
priority: low
added: 2026-12-23
---

# mq-add prints no ran-on line found for src/game diffs while the PC is down; it should say e2e owed, PC down

## Problem

mq-add prints no ran-on line found for src/game diffs while the PC is down; it should say e2e owed, PC down

## Proposed fix

Pure pcDownNotice(state, now) in tools/ci/mq-add-ran-on.ts, fed from the cached probe and reachable flag files (no fresh probe).

## Test

tests/repo/mq-add-ran-on-quiet.test.ts (pc down case).

## Outcome

Done: with the PC down mq-add prints `e2e owed (pc down, probe <age>)`; test tests/repo/mq-add-ran-on-quiet.test.ts.

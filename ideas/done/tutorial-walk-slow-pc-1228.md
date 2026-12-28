---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---

# The browser test of the practice lessons gives a slow computer time to restart the fight

## Goal

The test that walks practice lessons 1 to 11 failed twice in the full browser run of 28 December and held up the push.

## Outcome

The game was right: in the trace the lesson moved on about 2 s after the test's 20 s limit, with single steps taking 4 to 8 s on a loaded PC. The test now waits until the restarted fight is up before it presses keys, and each lesson has 60 s.
Long gate, as before: it walks all 11 lessons.

## Files

- `tests/e2e/tutorial.spec.ts`
- `ideas/done/tutorial-walk-slow-pc-1228.md`

Measured on the busy PC, six runs of each side by side: the old test failed 3 of 6 ("walking on the patch moves on to Lesson 10"), the new one passed 6 of 6.

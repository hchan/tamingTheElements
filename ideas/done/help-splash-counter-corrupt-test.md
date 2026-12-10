---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Pin Help splash counter recovery from corrupt stored values

## Problem

src/ui/screens/help-backdrop.ts `nextCount` resets a non-finite or negative stored `tte.helpSplash` to 0 and floors fractions, but no test covers corrupt values.

## Test

src/ui/screens/help-backdrop-counter.dom.test.ts: seed 'abc', '-3', '2.7', 'Infinity'; next stored value '1', '1', '3', '1'.

## Progress

- DONE: test added; real behaviour matched the expected values.

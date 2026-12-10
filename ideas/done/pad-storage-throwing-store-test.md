---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pad storage: throwing-store test

## Problem

The "tolerates a broken one" test in src/game/input/pad-bindings.test.ts only covers bad JSON. No test covers a store whose getItem/setItem throws (private mode, full quota).

## Proposed fix

Add a throwing-store case for readPadOverrides, writePadOverrides, readPadDeadzone and writePadDeadzone. Test only, no source change.

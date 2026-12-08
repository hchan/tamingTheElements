---
status: done
added: 2026-12-01
---

# first-run-hint: pin the literal super-cut event name

## Problem

The first-run-hint dom test dispatches the `SUPER_CUT_EVENT` constant, so renaming the real `'tte:super-cut'` string the game dispatches would not be caught.

## Proposed fix

Add a test that pins the literal event name the game dispatches (assert the constant equals `'tte:super-cut'` and that the dispatching code path emits that literal).

## Test

The new test fails when the dispatched string is renamed; the existing hint test stays green.

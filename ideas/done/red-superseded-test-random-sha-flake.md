---
status: done
added: 2026-11-30
size: S
sim: no
---
# red-superseded test flakes on a random sha containing "f1"

## Problem

tests/repo/red-superseded.test.ts asserts that the sha 'f1' is absent from a text, while a randomly generated sha such as f13241d contains the substring 'f1'. The test then fails for some random shas.

## Fix

Use a fixed sha in the test, or an assertion that cannot collide (for example a whole-token match instead of a substring check).

## Test

Run tests/repo/red-superseded.test.ts repeatedly (20 runs); it must pass every time.

## Files
tests/repo/red-superseded.test.ts

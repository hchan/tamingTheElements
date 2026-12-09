---
status: done
added: 2026-12-02
---

# isNativeWest has no direct test

## Problem

`isNativeWest` (src/game/assets/native-facing.ts:36) decides which baked sheets are drawn mirrored the other way round, and `looksWest` is built on it. No test calls it by name, so inverting the comparison would only show up as a wrong-facing sprite in the browser.

## Proposed fix

Add tests/repo/native-facing-is-native-west.test.ts asserting the function directly. No source change.

## Test

Known west sprites (abyssor, nykra, zephra) return true; east (fiara) and front (echo) sprites return false; unknown names, the empty string and inherited keys such as `constructor` return false. Mutating `=== 'west'` to `!== 'west'` must fail these cases.

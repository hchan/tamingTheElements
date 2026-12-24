---
status: done
priority: low
added: 2026-12-23
---

# Tester cheat to fill or empty the magic pool

## Problem

The magic go-live screenshot (M11: orbs full, then a Freeze) cannot be scripted without a way to set the pool.

## Proposed fix

Two one-shot `ArenaCheat`s, `magicFull` and `magicEmpty`, set team 0's `ArcadeT.magic` to `MAGIC_MAX` or 0 (src/core/tester/cheats.ts). No-op unless `magicOn` (Arcade plus `withMagic`). Panel buttons and the test-hook type carry them. Tester-only: arena cheats run only through the tester session bridge. No sim change.

## Test

src/core/tester/tester.test.ts "magic pool cheats".

## Outcome

Done: cheats, panel buttons "Fill my magic" / "Empty my magic", docs/TESTER-MODE.md line; tests in src/core/tester/tester.test.ts. No SIM_VERSION bump.

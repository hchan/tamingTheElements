---
status: done
priority: medium
added: 2026-12-12
---

# Hero info reads Trap and slot keys from the bindings, not literals

## Problem

hero-info.ts hard-coded the key labels (`SLOT_KEYS`, Trap `3` / `M`).

## Proposed fix

P1 labels come from `DEFAULT_BINDINGS` (`codeLabel` of slot1/slot2 second key, `actionKeyLabel` for the Trap). P2 has no binding table, so U, O and M stay literal constants. Displayed values are unchanged.

## Test

hero-info.test.ts asserts binding-derived labels equal Space/Enter/3 (P1) and U/O/M (P2); new signature-traps.test.ts checks names, effects and banned words.

## Acceptance

Same labels for default bindings; tsc, eslint of new code, vitest pass.

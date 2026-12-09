---
status: done
added: 2026-12-01
---

# idleLookOf proto-key returns Object function

## Problem

idleLookOf returned the Object function for prototype keys.

## Proposed fix

src/game/platform/idle-look.ts guards both table lookups with Object.hasOwn so prototype keys fall back to the default; a follow-up commit dropped non-null assertions.

## Test

src/game/platform/idle-look.test.ts gained a prototype-key case.

Done: idleLookOf guards both table lookups with Object.hasOwn; prototype keys fall back to the default.

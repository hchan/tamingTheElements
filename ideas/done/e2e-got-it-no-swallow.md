---
status: done
added: 2026-12-13
priority: medium
---

# e2e: stop swallowing the "Got it" hint click

Six e2e steps dismissed the hint with `.click({ timeout: 1000 }).catch(() => undefined)`, which hides a real click failure.

## Progress

- DONE slice: trap-art, trap-slime-shot and arcade-floor-contrast-shots now use `if (await card.isVisible()) await card.click();`.
- DONE slice: `tests/repo/e2e-swallowed-catch.test.ts` ratchets `.catch(() => undefined|{}|null)` per file in tests/e2e (fixture `tests/repo/fixtures/e2e-swallowed-catch.json`; remaining 5 are intentional and explained in the test header).

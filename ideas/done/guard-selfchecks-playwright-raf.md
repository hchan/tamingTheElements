---
status: done
added: 2026-12-15
priority: medium
---

# Self-checks for the playwright and rAF guards

tests/repo/playwright-guard.test.ts and tests/repo/e2e-inline-raf-guard.test.ts had no failing-case input. Each detector is now a function with a synthetic bad input (flagged) and a good input (passes). Tests only.

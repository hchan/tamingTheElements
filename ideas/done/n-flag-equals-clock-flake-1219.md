---
status: done
added: 2026-12-19
sim: no
size: S
priority: medium
---
Cause: the pc-greens case compared whole --n=3 and --n 3 outputs, but newestAgeH comes from the wall clock, so runs a moment apart differed (590.2 vs 590.3).
Fix: the test pins Date with vitest fake timers (Date only) and resets it before the second run; the e2e-runs case already injects fixed io.
Test: tests/repo/n-flag-equals.test.ts; proven by a 6-minute clock step between runs, which changes the output without the pin.

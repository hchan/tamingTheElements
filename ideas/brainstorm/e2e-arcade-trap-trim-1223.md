---
status: idea
added: 2026-12-23
size: S
priority: high
sim: no
class: chore
---

# Trim tests/e2e/arcade-trap.spec.ts (67 s, key test 43 s)

Goal: owner HIGH goal, full e2e under 30 min. tests/e2e/arcade-trap.spec.ts has 2 tests, 67 s; the key test takes 43 s. Profile where the 43 s goes, then remove real-time waits for the cooldown and trap expiry: step ticks instead, or rotate the touch-button test by UTC day following tests/e2e/support/victory-still-rotation.ts (read-only; never edit tests/e2e/support).

Acceptance: every assertion kept (or covered by the rotation every 2 days), green twice, spec time 30%+ lower.

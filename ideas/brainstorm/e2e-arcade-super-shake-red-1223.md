---
status: idea
added: 2026-12-23
priority: high
class: bug
---

# arcade-super.spec.ts:48 red: "first cast shake ends" never goes false

Nightly red (new): `tests/e2e/arcade-super.spec.ts:48`, `first cast shake ends`: `expect(...).toBe(false)` received true after the 10 s poll. Introduced when aa4cd85 reverted to the layout that waits out the first cast's real-time camera shake before the reduced-motion cast.

## Plan
Find why `arena.shaking()` (camera shakeEffect.isRunning) stays true, then fix the spec or the driver rather than loosening the assertion.

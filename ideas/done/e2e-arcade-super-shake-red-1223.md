---
status: done
added: 2026-12-23
priority: high
class: bug
---

# arcade-super.spec.ts:48 red: "first cast shake ends" never goes false

Nightly red (new): `tests/e2e/arcade-super.spec.ts:48`, `first cast shake ends`: `expect(...).toBe(false)` received true after the 10 s poll. Introduced when aa4cd85 reverted to the layout that waits out the first cast's real-time camera shake before the reduced-motion cast.

## Plan
Find why `arena.shaking()` (camera shakeEffect.isRunning) stays true, then fix the spec or the driver rather than loosening the assertion.

## Outcome
Cause: aa4cd85 put the full cast first and waited up to 10 s on the real-time camera shake (`arena.shaking()`) before the reduced-motion cast; on the first attempt it never went false (red, passed on retry: flaky, before-fix run on PC job raw-20261223-151123-short-7410ad). Fix: restore the reduced-motion-first order (revert of aa4cd85), so no real-time shake wait exists. Spec: tests/e2e/arcade-super.spec.ts, 6 of 6 green with --repeat-each=2 (PC job raw-20261223-152145-short-2a9db5), no retries.

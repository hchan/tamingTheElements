---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/min-text-shots.spec.ts wall time

Owner top priority: a full e2e run of 30 min or less. Cut the wall time of `tests/e2e/min-text-shots.spec.ts` by at least 30% (measured baseline, not the stale 120 s) without losing coverage of product behaviour that has no unit test: merge tests that boot the same page, take screenshots only when asserted or when SHOT_DIR is requested, sample one case per screen.

## Outcome

Spec: `tests/e2e/min-text-shots.spec.ts`. Changes: screenshots only when `SHOT_DIR` is set (none are asserted), both chat players boot in parallel, chat case d runs at 960x540 (the stricter Smallest size; cheaper SwiftShader fill). All computed-style assertions kept.

- Before: job raw-20261221-152440-short-564444, sha 0717f85, 4 passed, 1m12s job (playwright 1.2m, d = 50.0 s), PC load 8.5.
- After: job raw-20261221-152702-short-f311dd, sha a4bde98, 4 passed, 25 s (playwright 25.0 s, d = 16.4 s), PC load 9.6.
- Cut: about 65% (72 s to 25 s). Loads within 2x.
- typecheck exit 0; eslint of the spec exit 0.

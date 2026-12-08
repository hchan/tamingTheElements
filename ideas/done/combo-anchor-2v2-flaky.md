---
status: done
added: 2026-11-28
---

# combo-anchor 2v2 case flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/combo-anchor.spec.ts` "in 2v2 a victim" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

## Findings

The nightly failure (2026-11-26, main 3289384) was the case 4 line `expect(s.ceil).toBeGreaterThan(120)` ("the bench chips did not raise it"), not a missing counter. The ceiling is read once from the first `settled()` snapshot, which can predate the bench chips' published rects under load. Three repeat runs on the PC (4 each) passed, so it is a timing race in the spec, not an app bug.

## What shipped

`tests/e2e/combo-anchor.spec.ts` case 4 now polls (bounded, 90 frames) for `ceil > 120` before asserting. No src change.

## Shipped (2026-11-28)

Verified on main 4ffb4f480: spec green on 3 of 3 PC short-lane runs (jobs 20261129-004919-short-ca42dd, 20261129-010748-short-4e84bf, 20261129-013843-short-25686c); known-red entry set to fixed.

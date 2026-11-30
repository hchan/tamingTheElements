---
status: done
added: 2026-11-28
---

# pseudo3d-orbit three cases flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/pseudo3d-orbit.spec.ts` "orbit" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

## Diagnosis 2026-11-28 (builder)

Nightly collect log (main 3289384, 2026-11-26): all three cases fail at the same line, `expect(h).toBeDefined()` in `reel()` (spec line 53): no hero had `kind === 'reel' && parts > 0`. The spec is manual=1 (tick-driven, no waitForTimeout), so the stun is missing or shorter than 30 ticks (`ageTicks + leftTicks >= 30` in cc-fx-parts.ts), i.e. a sim/data change or a trap that did not land, not load. The 12 ticks of `step(1)` also run with the 2500 ms first-run card timer unrelated. Not reproduced: the single e2e run exited 89 (PC busy, Mac load 51.6/14, no runner). Next: rerun when a runner is free; if it fails, dump `a.characters()` status after the 8-tick step and check the trap stun length.

## Shipped (2026-11-28)

Verified on main 4ffb4f480: spec green on 3 of 3 PC short-lane runs (jobs 20261129-004919-short-ca42dd, 20261129-010748-short-4e84bf, 20261129-013843-short-25686c); known-red entry set to fixed.

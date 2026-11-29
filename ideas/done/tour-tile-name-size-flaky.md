---
status: done
added: 2026-11-28
---

# tour-tile-name-size flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/tour-tile-name-size.spec.ts` "tour tile names are 16 px" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

Resolved 2026-11-28: not reproducible on the idle PC (20/20 before); hardened the spec to wait on document.fonts.ready before measuring (20/20 after); load-dependent font fallback was the likely race.

## Shipped (2026-11-28)

Verified on main 4ffb4f480: spec green on 3 of 3 PC short-lane runs (jobs 20261129-004919-short-ca42dd, 20261129-010748-short-4e84bf, 20261129-013843-short-25686c); known-red entry set to fixed.

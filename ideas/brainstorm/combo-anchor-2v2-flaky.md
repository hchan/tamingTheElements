---
status: idea
added: 2026-11-28
---

# combo-anchor 2v2 case flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/combo-anchor.spec.ts` "in 2v2 a victim" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

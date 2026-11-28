---
status: idea
added: 2026-11-28
---

# pseudo3d-orbit three cases flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/pseudo3d-orbit.spec.ts` "orbit" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

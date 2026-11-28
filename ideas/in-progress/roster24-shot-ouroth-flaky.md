---
status: in-progress
added: 2026-11-28
---

# roster24-shot ouroth case flaky

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/roster24-shot.spec.ts` "ouroth" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

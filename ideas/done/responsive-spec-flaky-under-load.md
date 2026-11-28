---
status: done
added: 2026-11-28
---

# responsive.spec flaky under nightly load

Nightly full e2e (2026-11-28, main d162b902b): `tests/e2e/responsive.spec.ts` "responsive" failed; treated as load noise (P2 polish, does not block pushes) until `pnpm e2e:flake` classifies it. Next step: repeat run on the PC, then fix the test (wait or window) or the app race.

Done 2026-11-28: expectCanvasFits sampled the canvas rect once, right after boot/resize/scene start, before the next Phaser scale refresh under load; it now retries via expect().toPass (tests/e2e/responsive.spec.ts). 3 PC short runs green.

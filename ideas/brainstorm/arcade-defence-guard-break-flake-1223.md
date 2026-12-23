---
status: idea
added: 2026-12-23
priority: medium
size: S
sim: no
class: bug
---
# Fix arcade-defence guard-break flake

tests/e2e/arcade-defence.spec.ts "Arcade Versus: Q guards and E dashes, ..." (guard-break test) flaked in 4 of 6 full runs since 12-22 and failed in 4607d32 (overlapped by GPU A/B and builder runs); it passed 3 of 3 on an idle PC on 12-23 evening, so it looks load sensitive.

Goal: find the timing assumption (wait on a condition, not a raw timeout) and fix it in the spec or the code under test, without editing tests/e2e/support.

Acceptance: `corepack pnpm e2e:flake -- tests/e2e/arcade-defence.spec.ts --repeat 20` on the PC passes 20 of 20 with no retries, and the next 3 nightlies show it clean. Evidence and per-night table: [e2e-load-flakes-watch-1222](e2e-load-flakes-watch-1222.md).

---
status: done
added: 2026-12-08
sim: no
size: S
---
# fx-record-gfx-testkit

cast-fx-paint.test.ts, super-burst-view.test.ts and trap-paint.test.ts (src/game/fx) each copy the same Proxy that records `{ fn, args }` per Graphics call. Move it into src/game/fx/record-gfx-testkit.ts as `recordGfx<A>()`. danger-view.test.ts stays alone. Acceptance: `new Proxy` count 0 in the three tests, assertions unchanged, vitest passes.

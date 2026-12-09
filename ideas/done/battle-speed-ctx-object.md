---
status: done
sim: no
size: S
added: 2026-12-08
---

# battleSpeed takes a ctx object

`battleSpeed(online: boolean, replay: boolean)` in src/game/loop/fixed-step-driver.ts has two adjacent booleans. Change it to `battleSpeed(ctx: { readonly online: boolean; readonly replay: boolean })`, matching `effectiveGameSpeed`, and update Arena.ts and the two tests. No behaviour change.

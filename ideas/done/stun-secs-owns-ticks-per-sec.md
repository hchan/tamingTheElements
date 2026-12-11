---
status: done
sim: no
size: S
added: 2026-12-08
---

# stun-secs owns TICKS_PER_SEC

`src/game/hud/stun-secs.ts` (leaf, imports only `@core/menu-index`) exports `TICKS_PER_SEC` and `ceilSecs(ticks)`; `status-icons.ts` re-exports the constant and `secsLeft` calls `ceilSecs`. Other local copies untouched.

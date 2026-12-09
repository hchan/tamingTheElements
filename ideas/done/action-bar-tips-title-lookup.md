---
status: done
added: 2026-12-08
sim: no
size: S
---

# action-bar-tips title lookup

`slotWord` and the simple cases of `slotTip` in `src/game/hud/action-bar-tips.ts` repeat the same slot-kind title literals. Introduce one `Record<kind, title>` lookup used by both, output byte-identical.

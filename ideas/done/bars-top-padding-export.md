---
status: done
added: 2026-11-27
---

# Export BAR_TOP_PADDING from hud/bars.ts

`src/game/hud/bars-collect.test.ts` imports `BAR_TOP_PADDING` from `./bars`, but `bars.ts` declared it without `export`, so typecheck failed with TS2459.

What shipped: `BAR_TOP_PADDING` is now exported from `src/game/hud/bars.ts`; typecheck and `bars-collect.test.ts` pass.

---
status: done
sim: no
size: S
added: 2026-12-08
---
# link-quality stall share boundaries

Pin the exact `LINK_FAIR_STALL_SHARE` / `LINK_POOR_STALL_SHARE` boundaries of `linkQuality` in `src/game/net/link-quality.test.ts`, using the exported constants: at the share grades up, one stall below grades down. Test only; link-quality.ts unchanged.

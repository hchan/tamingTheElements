---
status: done
added: 2026-11-29
---

# Menu showcase: the 12 released roster24 heroes

Added kindrel, brazgor, ouroth, nykra, glimmaw, abyssor, quarrak, durrok, umbrel, hyalia, zephra and vortigal to `SHOWCASE_HEROES` (`src/ui/screens/showcase-data.ts`), using their existing `public/assets/img/map/<id>Large.png` portraits. `h()` gained an optional `aspect` (the portraits are not squares). Sizes follow the hitbox (150+ large, else medium); air heroes float. The hidden-art guard in `tests/repo/roster24-approval-records.test.ts` now asserts the opposite, since all 12 are released. Tests: `showcase-data.test.ts` (25 heroes, portraits exist).

---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---

# Round HUD: use BANNER_BONE for the remaining bone literals

`round-parts.ts` (grim text colour) and `round-result-view.ts` (`BONE`) repeated `'#ece2c8'`. Use the exported `BANNER_BONE` from round-cards.ts; the round-result-view test pins the bone text colour to it.

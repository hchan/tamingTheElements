---
status: done
sim: no
size: S
added: 2026-12-08
---

# Name the 1100 reference width in hud-life-row.ts

`src/game/hud/hud-life-row.ts` repeats the literal 1100 (CSS px reference width) in two text-scale helpers next to `PHONE_ARCADE_BOOST`.
Name it once (`SLIM_TEXT_REF_CSS_PX`) and use it in both. Behaviour-preserving; leave round-result-view.ts and round-parts.ts alone.
Acceptance: the literal 1100 appears once in hud-life-row.ts as code; hud-life-row tests pass.

---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: test
---
# Seven small view and platform modules had no direct test

Add tests for every player-reachable behaviour of screen-cover, wake-watch, unique-hero-ids, trap-refusal, text-color,
cc-wall-contact and super-area-paint.

## Outcome

No player-visible fault found. Tests added: src/game/app/screen-cover.dom.test.ts, src/game/platform/wake-watch.test.ts,
src/game/platform/storage/unique-hero-ids.test.ts, src/game/hud/trap-refusal.test.ts, src/game/hud/text-color.test.ts,
src/game/fx/cc-wall-contact.test.ts, src/game/fx/super-area-paint.test.ts.

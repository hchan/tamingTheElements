---
status: in-progress
priority: medium
added: 2026-12-24
sim: no
class: visual
size: S
---

# trap-press-refused-reasons-1224

Goal: a Trap press the game refuses says why. Today only a full team cap says so ([trap-box-team-cap-1224](../done/trap-box-team-cap-1224.md)); a press while the trap cools down, on an Earth rock or too close to another trap is silent. Rendering side only, no sim change.

Files: `src/game/hud/trap-refusal.ts`, `src/game/scenes/swap-feedback.ts`.

Test: `src/game/scenes/trap-refusal.dom.test.ts` (real sim), plus one throwaway PC browser run for screenshots.

Acceptance: each refusal shows one seen and spoken line; an accepted press says nothing.

---
status: idea
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Earth mirror readability (qa-r81 finding 3)

From qa-r81-findings #3: in an Earth mirror match the AI-side hero tint (src/game/views hero-grade.ts or similar; find with git grep) makes the two heroes hard to tell apart. Add a unit test that both sides' tints differ by a minimum luminance/hue gap in a mirror, and adjust the AI-side tint if red. View-only, no src/core. Accept: unit test, a headless real-game screenshot in .scratch/.

## Progress 2026-11-28

Foe aura and shadow tint already shipped (ideas/done/earth-mirror-foe-readability.md). Added `src/game/views/character-view-parts.test.ts` pinning a minimum colour/luma gap between player and foe aura tints (green). Screenshot `.scratch/earth-mirror/mirror.png` (Treenoc mirror, round-intro): the two trees look nearly identical; the crimson foe shadow is only a faint warm patch under the right tree and the aura is barely visible, so readability is still weak when the sprites are the same hero. Follow-up: a stronger foe cue (outline or small foe marker above head) if the owner wants it.

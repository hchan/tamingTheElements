---
status: idea
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Earth mirror readability (qa-r81 finding 3)

From qa-r81-findings #3: in an Earth mirror match the AI-side hero tint (src/game/views hero-grade.ts or similar; find with git grep) makes the two heroes hard to tell apart. Add a unit test that both sides' tints differ by a minimum luminance/hue gap in a mirror, and adjust the AI-side tint if red. View-only, no src/core. Accept: unit test, a headless real-game screenshot in .scratch/.

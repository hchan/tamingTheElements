---
status: idea
added: 2026-11-27
---

# Black strip under the arena at 1280x720 after a late blast

Split from `ideas/in-progress/qa-r84-findings.md` (P7), the only open item from that round.

A thin black band shows under the ground in the r84 `blast-late.png` shot at 1280x720. The backdrop (`src/game/views/backdrop.ts`) sizes the background image to 1280x720 at origin 0,0 and has no bottom fill, so any uncovered strip shows the clear colour.

Next step: take a 1280x720 screenshot after a late Fire Blast (`tests/e2e/fire-blast-fade-shot.spec.ts` is a starting point). If the band is there, extend the ground fill to the bottom of the game box (presentation only, not `src/core`) and add a test that fails without it. If it is not there, close this idea.

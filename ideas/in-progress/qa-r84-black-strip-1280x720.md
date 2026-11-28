---
status: idea
added: 2026-11-27
---

# Black strip under the arena at 1280x720 after a late blast

Split from `ideas/in-progress/qa-r84-findings.md` (P7), the only open item from that round.

A thin black band shows under the ground in the r84 `blast-late.png` shot at 1280x720. The backdrop (`src/game/views/backdrop.ts`) sizes the background image to 1280x720 at origin 0,0 and has no bottom fill, so any uncovered strip shows the clear colour.

Next step: take a 1280x720 screenshot after a late Fire Blast (`tests/e2e/fire-blast-fade-shot.spec.ts` is a starting point). If the band is there, extend the ground fill to the bottom of the game box (presentation only, not `src/core`) and add a test that fails without it. If it is not there, close this idea.

Builder note (idea-b70, 2026-11-27): could not take the 1280x720 screenshot. The e2e router found the PC busy for 300 s and the run was cancelled (exit 130); agents may not force the Mac. Code reading: Backdrop draws the bg and vignette at 0,0 sized 1280x720 and the arcade arena pans wider, so a band could show where the camera sees past the image. Not confirmed. Next: rerun `pnpm e2e -- tests/e2e/fire-blast-fade-shot.spec.ts` when the PC is free and look at late.png.

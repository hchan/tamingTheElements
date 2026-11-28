---
status: idea
added: 2026-11-27
---

# QA r46 leftovers: Wispera/Rokcore halo, 1920 check, reduced-motion hit

Split from `ideas/done/qa-r46-findings.md` (triage 2026-11-21). Everything else in r46 is fixed or obsolete (phone work was dropped).

- Art halo: the Wispera dithered halo and the menu Rokcore backdrop matte contour still show halo artefacts. This is art polish, so the art-director agent approves any change (also in `qa-r127-tour-foe-scale-wispera.md`).
- 1920x1080 picker: the `min-width: 1600px` block at the end of `src/ui/styles/main/15-picker-720p.css` is in place, but no real-game 1920x1080 screenshot confirms it yet. Take one headless (play-local skill) before calling it verified.
- Reduced motion: the r46 report that a hit did not register (Pax stayed at 690/690 over five overlapping manual steps) was not reproduced. A targeted headless check with a fixed input sequence is still needed. The still-mark path is `src/game/fx/hit-mark.ts`.

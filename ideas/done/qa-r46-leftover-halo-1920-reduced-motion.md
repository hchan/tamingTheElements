---
status: done
added: 2026-11-27
---

# QA r46 leftovers: Wispera/Rokcore halo, 1920 check, reduced-motion hit

Split from `ideas/done/qa-r46-findings.md` (triage 2026-11-21). Everything else in r46 is fixed or obsolete (phone work was dropped).

- Art halo: the Wispera dithered halo and the menu Rokcore backdrop matte contour still show halo artefacts. This is art polish, so the art-director agent approves any change (also in `qa-r127-tour-foe-scale-wispera.md`).
- 1920x1080 picker (still open, 2026-11-28): the `min-width: 1600px` block at the end of `src/ui/styles/main/15-picker-720p.css` is in place, but no real-game 1920x1080 screenshot confirms it yet. Take one headless (play-local skill) before calling it verified. Attempt: a scratch spec through `corepack pnpm e2e` at 1920x1080 queued on the PC (short lane, "PC busy") and never ran; cancelled, nothing saved. Retry when the PC lane is free.
- ~~Reduced motion~~ (verified 2026-11-28, code read + existing spec, no new test): `hit-mark.ts` is view-only (no sim import, it only sets the still-mark pose and alpha); the sim in `src/core` does not read reduced motion, so a hit cannot depend on it. The existing `tests/e2e/hit-mark-element.spec.ts` runs the reduced-motion case in both modes and asserts the foe's HP drops (the 80-step loop); it covers the path. The r46 five-step sequence was not replayed (no browser run).

Result 2026-11-28: reduced-motion hit verified by code read and existing hit-mark-element spec; 1920x1080 picker screenshot not obtained (PC busy, cancelled). Stays in brainstorm; art halo bullet left to art session.

Result 2026-11-28 (idea-b113): 1920x1080 picker verified. `tests/e2e/picker-1920.spec.ts` screenshots the real Versus picker and asserts no tile is clipped, overflows its box or the page, and all tiles sit above the Fight bar; PNG viewed, layout is clean, no CSS change needed. e2e ran on: PC (job 20261128-081800-short-3ebed5, short lane). Remaining: art halo bullet (art session) only.

What shipped (2026-11-28, qa-r46-leftover-halo-1920-reduced-motion): closed with no code change. Reduced motion and the 1920x1080 picker were already verified (above). The remaining halo bullet is baked into the Wispera and Rokcore sprite art (DISPLAY_SCALE is the only presentation lever and is already tuned, see qa-r127); there is no CSS or fx fix in scope, so a redo belongs to the art session with art-director approval. No screenshot: nothing visual changed.

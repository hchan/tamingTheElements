---
status: done
shipped: mired gets three head-height muck drips, long stun gets bigger stars plus a halo ring (cc-fx-parts.ts), static in reduced motion, tests pin both
added: 2026-11-27
---

# CC body cue is faint on the victim (from qa-r57)

Source: `ideas/done/qa-r57-findings.md` (still open after the r57 CC overlay). The mired ring is a thin circle at the feet, and a stunned or dazed victim shows no pose or tint change (`ov-mired-1.png`, `cc-daze-cyclonius-16-3.png`). The CC chip sits at the top of the screen, which is by design (the lane is under the life bars), so the body is the only cue at the fighter.

Work: a stronger on-body marker for mired, stun and daze (a dizzy-star or tint pulse over the head, in the spirit of Street Fighter's dizzy stars), kept reduced-motion safe and not relying on colour alone (a11y rule). Files: `src/game/fx/cc-overlay*.ts` (the CA4 overlay view), with a test on the marker state.

Acceptance: real-game screenshots of mired and daze on a fighter at 1280x720; the cue is visible in a still; test pins the cue per CC kind; no `src/core` change.

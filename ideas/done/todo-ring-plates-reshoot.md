---
status: done
added: 2026-11-27
---

# Status-effect ring plates re-shoot

Goal: re-shoot the status ring plates (see ideas/done/status-effect-ring-art.md).
Next step: regenerate via the art pipeline and get art-director approval on a contact sheet.
Files: tools/assets, public/assets ring plates. Size S. Sim-blocked: no. Shared files: asset manifest.

## Re-shoot 2026-11-29
Re-shot with `SHOT_DIR=.scratch/ring-plates pnpm e2e -- tests/e2e/status-ring.spec.ts` (4 passed, PC). Shots: `.scratch/ring-plates/water-slow.png` and `water-none.png` (gitignored; no committed location is named, and rings are Graphics-only on main, see ideas/done/status-effect-ring-art.md). Slow ring shows as an orange-gold elliptical ring under the water dragon's feet on the blue water stage; the no-status crop has no ring.

---
status: done
added: 2026-11-27
---

# Versus picker copy crowds the sticky Fight footer (desktop)

From QA r116 item 9: at 1280x720 the hero-select explanatory text sits right above the sticky Fight footer, so the copy and the footer compete for space. Shot: `02-versus-picker.png` (r116, not kept). Phone sizes are covered by the parked r89 P2 and do not apply.

Idea: check the desktop picker in a fresh screenshot; if the copy still crowds the footer, tighten the copy or move it into the detail pane. Files to check: `src/ui/screens/hero-panel.ts`, `src/game/app/arcade-versus.ts`.

Shipped: the Versus team-size hint is shortened to one line (about 50 characters, was 89); a test pins it at 60 or fewer.

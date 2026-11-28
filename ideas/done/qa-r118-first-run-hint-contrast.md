---
status: done
added: 2026-11-27
---

# QA r118: first-run battle hint contrast

Leftover from the qa-r118 triage (low, not measured). The in-fight first-run card (`.firstRunHint` in `src/ui/styles/main/09-help-first-run.css`, logic in `src/game/app/first-run-hint.ts`) may be too low in contrast over the arena. Measure the text and background contrast on a real-game screenshot (play-local skill, headless) and raise it to WCAG AA if it fails. Check it in both the normal and compact (short window) card.

Shipped: already done by c47743662 (qa-r119 N1): solid #0e0c20 panel, #f6efe2 text (about 16:1, pinned by tests/repo/first-run-hint-css.test.ts), 16px in the normal and 720p strip cards.

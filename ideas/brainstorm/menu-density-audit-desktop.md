---
status: idea
added: 2026-11-29
sim: no
size: S
parent: menu-cleanup
---

# Menu density audit at desktop sizes

Slice of [menu-cleanup](menu-cleanup.md) (its last open item after MENU-B, see [menu-versus-hero-panel-collapse](menu-versus-hero-panel-collapse.md)). Desktop only (phone and touch work is dropped).

Goal: screenshot every menu screen (World Tour, Versus, Online, Settings, Help) headless at 1280x720 and 800x600, list for each the primary action and any element that competes with it (extra paragraphs, duplicate buttons, long hints), and fix at most three clear offenders with the smallest text or layout change.

Files: `src/ui/screens/*` and their dom tests; no src/core. Player-facing words unchanged (never Classic, Arcade, ruleset, Capture).

Acceptance: screenshots in `.scratch/`, a one-line verdict per screen in this file's Progress, a dom test per fix that fails without it, `pnpm gate:commit` green. Avoid `arcade-versus.ts` while `menu-versus-hero-panel-collapse` is in flight.

---
status: done
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Menu density audit at 1280x720

From menu-cleanup: only the density audit is left. Measure menu, Versus and Settings screens at 1280x720 in headless Playwright, list elements below 12 px or crowded, fix cheap CSS wins (files under 500 lines). Accept: screenshot before and after, no layout e2e regression.

## Findings (2026-11-28, headless Chromium 1280x720, `.scratch/menu-density/audit.cjs`, before/after PNGs and txt there)

- No visible text below 12 px on menu, Versus or Settings. Menu fits 720 px with no scroll.
- Versus fits 720 px; the hero lesson lines sit below the fold inside the scroll area (by design, "More below"). Fixed: the side-panel stats line was cut ("HP 270 · S...") and now wraps (06-versus-picker.css).
- Settings page is 1506 px tall (2.1 screens); group legends used the page-title size. Trimmed to 1.4em (16-settings-sections.css), page now 1475 px: small win only.
- Still open: ability chips in the Versus side panels break mid-word ("Translucen t Flame"); Settings is long, with Save/Back at the very bottom and a repeated "Display" summary plus "Display Size" legend; Settings Advanced section is five more screens of tester options (collapse by default or move to its own page).

## Closed (2026-11-29)

All findings shipped on main: density CSS 87343ca63, chip word wrap 8423e9674, Settings bar pinned 411c08a78, Advanced collapsed (settings-advanced-details-collapse). Nothing left.

---
status: done
added: 2026-11-28
---

# Real-game screenshot check of the menu colour shifts

Headless Chromium (Playwright, dev server, 1280x800) on main 028ac8cfb. Shots were in the worktree `.scratch/` (gitignored): main menu, Versus picker, Fight! hover.

- Main menu: white and pale text on the purple buttons, gold title; all legible. No earth or ready-green element on this screen.
- Versus picker: earth tint (#00a000) shows as green hero-card borders and the Fight! button is a clear green with bold white text; legible, earth reads as green next to the blue, grey and orange element borders.
- Fight! hover: it uses its own `.vsFight` rule (rgb(0,119,0)), white bold text, readable.
- `--color-ready-hover` (#080) applies to `.readyToEnterPortal/.readyToEnterBattleground:hover` on the Garrison screen, which is empty with a fresh profile ("No heroes yet"), so that hover was not captured; the static test covers it (white on #080 is above 4.5:1).

No CSS change needed. `tests/repo/menu-css-contrast.test.ts` (27 tests) and typecheck pass.

Open: a Garrison hover shot needs a seeded profile with heroes.

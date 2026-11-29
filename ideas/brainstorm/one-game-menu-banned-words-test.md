---
status: idea
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Test: no banned player-facing words

Left over from one-game-menu: add a repo/dom test that scans player-visible strings (menu, help, HUD labels in src/ui and src/game/hud) for the banned words Classic, Arcade, ruleset, Capture. Files: tests/repo (new). Accept: test passes on main; fails if a banned word is added to a visible string (allow code identifiers and comments).

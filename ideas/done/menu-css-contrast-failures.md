---
status: done
added: 2026-11-28
---

# Menu colour tokens below WCAG AA 4.5:1

`tests/repo/menu-css-contrast.test.ts` (measured, static parse of `src/ui/styles/main/01-base.css`) found three declared pairs under 4.5:1. They are pinned in its `KNOWN_FAIL` set; fixing a colour means deleting the entry.

- `--color-earth` (`green`, #008000) on `--color-bg` (#000): 4.09:1, both normal and high contrast. Lighten the token (about #00a000 reaches 4.5+) or keep it only for non-text uses.
- `--color-fg` (white, forced by `.readyToEnterPortal:hover` / `.readyToEnterBattleground:hover`) on `--color-ready-hover` (#0c0): 2.18:1 in the normal scheme. Darken the hover background (high contrast already uses #006400).

Colours were not changed by the test WP. A visual change needs a real-game screenshot.

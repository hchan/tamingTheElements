---
status: done
added: 2026-11-29
---

# The .heroPractise button has no CSS

The `.heroPractise` button in the hero grid/detail has no style rules. The fix belongs in the shared `main/07-hero-grid.css`, so the builder must claim that file first (`pnpm pool:check <slug> --shared <file> --claim`) before editing.

Acceptance: button styled like the other hero-detail actions; real-game screenshot of the hero select screen.

Done 2026-11-29: the rules were already on main (d813a07a6, menu-cleanup); this WP added tests/repo/hero-practise-button-css.test.ts and a real-game screenshot check.

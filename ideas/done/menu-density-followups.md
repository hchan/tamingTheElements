---
status: done
added: 2026-11-29
sim: no
size: S
parent: menu-cleanup
---

# Menu density follow-ups (from the desktop audit)

From [menu-density-audit-desktop](../done/menu-density-audit-desktop.md); screenshots were in the menu-density worktree `.scratch/menu-density/`.

- Versus at 800x600: the Computer panel's name and SUGGESTED tag float right of an empty portrait box (versus-800.png). CSS or arcade-versus.ts; FIXED 2026-11-29 (versus-800-panel): the Computer stack was ~130 px wide so the row detail was 0 px; the row and hero panel now wrap text in picker-compact.css (max-width 1000px).
- Help: the 6 jump chips and the 7 page-link chips (Key Bindings ... About) look identical in two rows; give the second row its own small label ("More help") or a different look. Keep helpJump tests.

Shipped: versus-800 fixed (versus-800-panel); "More help" label pinned in src/ui/screens/help.dom.test.ts (help-more-help-chip-label).
- Help: the page-link chips now carry a "More help" label (216ca5234, help-more-help-chip-label; test in help.dom.test.ts). Verified 2026-11-29 at 800x600 (.scratch/menu-density-followups/help-800.png). DONE.

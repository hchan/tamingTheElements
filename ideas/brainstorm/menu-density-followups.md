---
status: idea
added: 2026-11-29
sim: no
size: S
parent: menu-cleanup
---

# Menu density follow-ups (from the desktop audit)

From [menu-density-audit-desktop](../done/menu-density-audit-desktop.md); screenshots were in the menu-density worktree `.scratch/menu-density/`.

- Versus at 800x600: the Computer panel's name and SUGGESTED tag float right of an empty portrait box (versus-800.png). CSS or arcade-versus.ts; wait for the hero-panel-collapse builder.
- Help: the 6 jump chips and the 7 page-link chips (Key Bindings ... About) look identical in two rows; give the second row its own small label ("More help") or a different look. Keep helpJump tests.
- Online: the "Your name" label and white input sit unstyled between Find and Show open games; style like the other rows.
- Settings: Accessibility descriptions are two lines each; trim to one.

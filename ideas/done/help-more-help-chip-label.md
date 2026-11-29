---
status: done
added: 2026-11-29
sim: no
parent: menu-density-followups
---

# Help: label the second chip row ("More help")

From [menu-density-followups](../brainstorm/menu-density-followups.md) (Help bullet). On the Help screen the 6 jump chips and the 7 page-link chips (Key Bindings ... About) look identical in two rows. Give the second row its own small "More help" label or a different look. Keep the helpJump tests green.

Files: src/ui/screens/help*.ts, help CSS under src/ui/styles, matching dom tests. Non-sim; screenshot at 800x600 and 1280x720.

Progress: done 2026-11-29 (help-more-chip-label): "More help" label (p.helpMoreLabel) above the page-link chips; dom test pins it; shots at 800x600 and 1280x720 checked.

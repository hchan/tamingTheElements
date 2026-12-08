---
status: done
added: 2026-11-29
sim: no
size: S
---

# Garrison mode buttons: contrast, wrap and gap

Findings from `tests/e2e/garrison-hover-shot.spec.ts` screenshots: the disabled mode buttons (Enter Battleground, Practice, Enter Portal) look low contrast (about 3:1, an estimate; to be measured), "Enter Battleground" wraps to two lines, and the three buttons touch each other.

Fix: CSS only in `src/ui/styles/main/02-menu-controls.css` (rules for `#enterBattlegroundContainer` etc.). Keep the disabled look but reach about 4.5:1 text contrast, add a gap between the buttons, and stop the wrap. Test: a measured second test in the hover-shot spec (long gate, visual).

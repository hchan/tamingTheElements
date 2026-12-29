---
status: done
added: 2026-12-29
priority: medium
sim: no
class: bug
---

# Rooted cards say Run, Dash and Charge are blocked too

Under SIM_VERSION 192 a root (a Snag rope or a Freeze) stops walking, Dash (and so the Dash chord jump), Charge and Run. The SNAGGED and FREEZE status cards said only that the hero cannot walk, and the Snag ability card named no move.

## Outcome

The SNAGGED card, the FREEZE card and the Snag ability card now use the same words as the Snag and Freeze lines ("no walking, Dash, Charge or Run", `ROOT_BLOCKS` in `src/game/platform/cleanse-info.ts`). `tests/repo/help-words-match-rules.test.ts` runs each move rooted and free on the sim and holds every line to those words. Words only, no rule change; no picture was taken.

Left as it is: the hero detail screen (`#character_<id>`, no link to it found in the menus) still prints the legacy Entangling Vines data line "cannot move or cast any abilities" for Treenoc.

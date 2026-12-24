---
status: done
kind: owner
priority: low
added: 2026-12-12
sim: no
size: S
---

# board-menu-placement-owner

Owner decision: where does the Board (Archon-style strategic layer) appear to players, and when does the off-by-default `boardMenu` flag turn on? The code is built and dark: the toggle on the Versus and World Tour screens ([../done/board-menu-toggle-ui.md](../done/board-menu-toggle-ui.md)), run routing ([../done/board-run-routing.md](../done/board-run-routing.md)), the scene, the result card and the e2e round trip. Parent: [../done/archon-board-layer.md](../done/archon-board-layer.md); design: docs/design/archon-board.md.

Questions for the owner: (1) a toggle inside World Tour and Versus (as built) or a separate menu entry; (2) ship the flag on by default, and from which date; (3) final player-facing wording (the menu stays World Tour, Versus, Online, Settings, Help; no mode words).

Not for builders: hidden until the owner answers.

Acceptance: the owner picks the placement; a follow-up S idea then flips the flag and adjusts copy.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: owner question still unanswered, nothing on main since 2026-12-19 changes the board flag (only the board-toggle e2e assertions moved to unit tests, f496c0ff0). Next slice: none for builders until the owner answers.

## Outcome

Versus only, unticked, no flag, no World Tour toggle; decided by the coordinator under the owner's 2026-12-23 rule to decide everything autonomously. The wording is "Board" with "Move heroes on a board; each clash is a fight". Built by [board-menu-go-live-1224](board-menu-go-live-1224.md).

---
status: idea
added: 2026-12-28
priority: low
sim: no
class: bug
---

# An Online fight that stops on an error screen tells the opponent at once

`guardGame` closes a game that throws inside a frame (missing fighter art, `Arena.create` throwing) and shows the "game
stopped" screen. In an Online fight nothing is sent to the opponent: they wait for the start or silence timeout (up to
30 s) unless the player presses Back, which does tell them. The fix is for the Online screen to hear that its game was
closed by the guard and leave the fight the same way `startQuickArena` does when Phaser refuses to start.

Found by reading the code, not reproduced.

---
status: done
added: 2026-11-12
---

# Cooldown trading and burst windows

Source of the idea: World of Warcraft arena PvP. WoW arena is about when to spend big cooldowns and when to force the enemy's. Add a visible enemy cooldown tray (Super, Dash, break-free) so a player can read and bait. HUD change, view only.

Done: the FOE tray (`src/game/hud/foe-tray.ts`, commits 27baa8c0 and 449ac21e) shows the opponent's ability boxes and Dash as ok or seconds left, view only. Super is read from the foe meter above it (the art director removed the duplicate segment). There is no break-free cooldown in the sim (a daze is a mash, not a timed ability), so nothing to show there.

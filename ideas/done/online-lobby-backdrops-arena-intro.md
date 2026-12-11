---
status: done
priority: low
added: 2026-12-10
---

# Online lobby backdrops: arena intro screen

Parent: [online-lobby-backdrops-slot](online-lobby-backdrops-slot.md). Checked on main: there is no arena-intro DOM screen to wire. The in-match "ROUND n" intro is a Phaser banner (src/game/hud/round-announcer.ts, round-cards.ts) that already draws the lazily loaded splash `plate` texture behind it (`roundPlateKey`, `roundBackingFor`). The splash.json `intro` group therefore has no consumer; no screen was invented. Using the `intro` art for that banner would be a Phaser texture-loading change (new idea if wanted). No code changed, so no screenshot was taken.

---
status: done
added: 2026-11-27
---

# Visible ready cue after the round intro

From QA r110 #11 (see [qa-r110-findings](../done/qa-r110-findings.md)).

Shipped: the round intro is shorter, `ROUND_INTRO_TICKS` 90 -> 70 (1.4 s, SIM_VERSION 51).

Still open: the first input after "FIGHT!" has no visible ready moment (no flash or pulse on the arena or action bar when the fight opens), so a first key press can look ignored. Add a short, reduced-motion-safe cue on the fight start. Presentation only (`src/game/scenes`, HUD lane); no sim change. Check with a real-game screenshot.

Closed 2026-11-28 (already shipped, no code change): the FIGHT! banner (round-announcer.ts, FIGHT_BANNER_TICKS 30) opens the fight with a scale-in, dark band and warm halo (round-view.ts drawHalo/haloFor, halo off under reduce motion, banner stays), plus an assertive "Fight!" announcement.

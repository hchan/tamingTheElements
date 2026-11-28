---
status: idea
added: 2026-11-27
---

# Clash halos still cover heroes? (from QA r109 #7)

Source: `ideas/done/qa-r109-findings.md` item 7. The thinning part is in place: `src/game/fx/clash-fx.ts` dims the defence rings (guard, spike, flash) to `CLASH_DIM` = 0.35 during a clash burst. Still unverified: whether the big vortex and the damage numbers over both heroes still hide the silhouettes in Fire and Earth clashes.

Next step: one real-game screenshot pair (headless Chromium, `play-local` skill) of a Fire and an Earth clash. If both silhouettes read, close this idea. If not, fade the vortex on the defender while the attacker's effect plays. Visual work needs the screenshot before it is called done.

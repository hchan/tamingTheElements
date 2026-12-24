---
status: done
priority: low
added: 2026-12-23
---

# Unit tests for arcade view-data e2e assertions

## Problem

Fourteen arcade-*.spec.ts files each boot an Arcade Versus arena; a later WP merges them into one boot. The view-data assertions in
eight of them (audio, charge, juice, super, terrain, weather, trap, rounds) should be unit tests so the merged spec keeps only the
page-level journey.

## Proposed fix

Map every assertion to an existing unit test or a new one; add only real gaps. No e2e spec is edited here.

## Test

New: `src/game/fx/super-runner-water.test.ts`; extended: `src/game/fx/weather-view.test.ts`, `src/game/fx/terrain-view-chips.test.ts`.

## Progress

- 2026-12-23 claimed; read all eight specs, matched each assertion against the unit tests by literal, filled three gaps.

## Outcome

Three tests added (each shown to fail with the pinned logic broken, then restored from a `.scratch` copy): super-cinematic.ts `SUPER_DIM`
0.2 to 0.4 (2 failures) and reduced-motion zoom guard removed (1), weather-fx.ts `Math.ceil` to `floor` (2), terrain-view-frame.ts stage
element index fixed to 0 (3). No e2e spec was edited. "page-level, keep" = needs the real page (boot, keyboard, real hash, listeners, real
sim and AI); all eight specs keep a boot-and-listeners journey for the merged arcade boot, but most view-data lines can go.

| spec:line | assertion | unit test |
|---|---|---|
| audio:25 | 2 cues after intro, nodes > 0, KO stinger +1 | src/game/audio/arcade-audio.test.ts:68 (six cues, 16 voices), arcade-audio-cues.test.ts:94 |
| audio:25 | leave: mounted false, nodes 0 | src/game/audio/arcade-audio.test.ts:152-160 |
| audio:25 | audio unlock, AI live ticks play more, listeners 0, no page errors | page-level, keep |
| audio:65 | Classic never loads the arcade audio chunk | page-level, keep (request log) |
| charge:45 | CHARGE! pop, afterimages, "You charged." | src/game/fx/defence-fx.test.ts:74 |
| charge:45 | H key moves Pax toward the foe, #arcadeCharge visible, quit, listeners 0 | page-level, keep |
| charge:72 | reduced motion: word and line, no ghosts | src/game/fx/defence-fx.test.ts:80 |
| charge:85 | touch button holds the key | page-level, keep |
| charge:97 | "Charge ready in N.Ns" | src/game/hud/swap-notice.test.ts:81-89 (text); live region wiring page-level |
| juice:57, 69 | Classic white flash, fades then clears | page-level, keep (real pixels); no new unit written |
| juice:82, 106 | flash, "N" / "N COUNTER" numbers, combo, meter, paused hold, no shake | src/game/hud/arcade-hud-numbers.test.ts:22-31, src/game/fx/camera-shake.test.ts:27; combo and meter values need a real sim, page-level |
| juice:125 | grey number never over a pop | src/game/hud/damage-number-clear-of-pops-audit-1218az.test.ts (math); the 1280x720 overlap on a real scene stays page-level |
| super:58 | GLACIER CRASH, WATER, dim 0.2, band 1, zoom, camZoom, reduced: slide 0 zoom 1 | NEW src/game/fx/super-runner-water.test.ts:58, :66, :72; src/game/fx/super-cinematic.test.ts:19-40 |
| super:58 | listeners unchanged, no errors | page-level, keep |
| super:110 | super during FIGHT! takes the centre | page-level, keep (banner vs cut ordering on a real scene) |
| super:135 | Classic: no cut-in | page-level, keep |
| terrain:37 | Classic never loads terrain-view, probe undefined | page-level, keep |
| terrain:49 | patches, labels, backdrop = [fire, water, earth, air][stage-1] | NEW src/game/fx/terrain-view-chips.test.ts:70 (all four stages); terrain-view-chips.test.ts:57 |
| terrain:49 | telegraph alpha < 1, nextBackdrop > 0 | src/game/fx/terrain-fx.test.ts:159-163 |
| terrain:49 | live lines "will turn to fire", "turns to fire", "You stand on a fire patch" | src/game/fx/terrain-fx.test.ts:34, :52, :104 |
| terrain:49 | FIRE x2 badge | src/game/fx/terrain-fx.test.ts:181, terrain-view-chips.test.ts:57 |
| terrain:49 | Sunshine cast turns the real stage, aim arrow hidden at bottom edge, listeners 0 | page-level, keep |
| rounds:45 | ROUND 1, FIGHT!, K.O. PERFECT, YOU WIN ROUND 1, ROUND 2 banners and lines | src/game/hud/round-announcer.test.ts:89, src/game/hud/round-view.test.ts:127-130 |
| rounds:45 | timer "90", whole seconds | src/game/hud/round-announcer.test.ts:192 |
| rounds:45 | hero-name cards, scale-in > 1 | src/game/hud/round-cards.test.ts:80, round-announcer.test.ts:186 |
| rounds:101 | Classic has no round HUD | page-level, keep |
| rounds:108 | DOUBLE K.O., ROUND n DRAW, SUDDEN DEATH banner, line, "SUDDEN nn" in #c07ab0 | src/game/hud/round-announcer.test.ts:108, :195-226; round-view.test.ts:75-78 |
| rounds:108 | sudden-death HP cap (hp < maxHp/5) | src/core/sim/systems/arcade/round-match.test.ts (SUDDEN_HP_PM) |
| trap:35 | trap marker label "Fire Bomb/Puddle/Spike/Gust", team, one marker | src/game/fx/trap-fx.test.ts:9-12, trap-view.test.ts:59 |
| trap:35 | slot shows cooldown seconds, #arcadeTrap visible, Z key, quit, listeners 0 | page-level, keep |
| trap:66 | touch Trap button | page-level, keep |
| weather:68 | badge RAIN 10, SAND 10, ECLIPSE 10, called lines, particles, tint, callScale | src/game/fx/weather-view.test.ts:185, :206, weather-fx.test.ts:53, :93, :103-104 |
| weather:68 | chip "WEATHER 0%/60%/READY", fill 78 / 130 | src/game/fx/weather-view.test.ts:142-149, weather-fx.test.ts:116-120 |
| weather:68 | after 120 ticks RAIN 8, call gone, bar shorter | NEW src/game/fx/weather-view.test.ts:219 |
| weather:68 | R with empty charge does nothing, Rain by Curomo AI, expiry line "The Eclipse is over." | src/game/fx/weather-view.test.ts:271 (line); casting through the real sim is page-level |
| weather:113 | reduced motion: callScale 1, particles 0, tint 0.2 | src/game/fx/weather-view.test.ts:289 |
| weather:113 | Classic never loads weather-view | page-level, keep |
| weather:134 | Gale, Sunshine badges, weather boxes vs chips overlap | src/game/fx/weather-view.test.ts:243-256 (Gale); the overlap needs real chips, page-level |
| weather:134 | R key, touch Weather button, quit, listeners 0 | page-level, keep |

Which specs could shrink: audio, charge, trap (keep only boot, one key press, quit and listeners); terrain and rounds (keep the Classic
no-chunk checks and the sudden-death journey); weather (drop the RAIN/SAND/ECLIPSE label and chip-text expects, keep casting through the
sim and the overlap check); super (keep the FIGHT! ordering and Classic); juice (keep the pixel-level flash tests).

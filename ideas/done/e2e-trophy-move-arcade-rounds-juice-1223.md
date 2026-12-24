---
status: done
priority: high
added: 2026-12-23
---

# Move arcade weather, juice, rounds and defence e2e assertions to unit tests

Progress: 2026-12-23 builder added 4 new test files and mapped every assertion (see Outcome); the e2e specs are left for the later deleting builder.

## Problem

tests/e2e/arcade-weather.spec.ts (51 s), arcade-defence.spec.ts (49 s, its guard-break test is a nightly flake), arcade-juice.spec.ts (43 s) and arcade-rounds.spec.ts (40 s) check rules and view logic, not journeys (Testing Trophy).

## Proposed fix

Point each assertion at an existing unit test or add one; no src change.

## Test

See the Outcome table.

## Outcome

New tests: src/core/agents/scripted-ai/arcade-weather-first-call.test.ts (AI calls Gale vs fire, not when favoured), src/game/hud/round-sim-flow.test.ts (real sim events to banner words: ROUND 1, FIGHT!, K.O. PERFECT, result, ROUND 2, 2-2 into SUDDEN DEATH), src/core/sim/systems/arcade/juice-charge-combo.test.ts (Charge then Ice Shock combo and meter split), src/game/fx/defence-lines.test.ts ("Your guard broke."). Each was shown to fail with the pinned code broken (weatherSensible, the SUDDEN DEATH word, METER_TAKE_PM, the guard-break line) and restored. e2e specs untouched.

Verdict per TEST ("deletable" or "keep: reason"):

| spec test | verdict |
| --- | --- |
| weather: Arcade demo Rain, Sandstorm, Eclipse, expiry | deletable (journey parts below are wiring-only; chip, badge, lines, ends pinned) |
| weather: reduced motion; Classic never loads the view | keep: Classic never requests the weather-view chunk is a lazy-load wiring check (the reduced-motion half is deletable) |
| weather: Arcade Versus Gale, R key, touch button, 0 listeners | keep: real-page wiring of R key, touch button and leaving the arena (0 listeners); the rest deletable |
| juice: Classic hit flash, no Arcade HUD | deletable |
| juice: Classic light fades softly then clears | deletable |
| juice: Arcade flash, numbers, combo, hold while paused | deletable |
| juice: Arcade reduced motion | deletable |
| juice: DMGNUM-1 no grey number over a pop | deletable |
| rounds: Arcade Versus ROUND 1 ... ROUND 2, 0 listeners | keep: lazy round-HUD chunk loads and leaves 0 listeners in a real match (words and timing are pinned) |
| rounds: Classic has no round HUD | deletable |
| rounds: 2-2 draw, sudden death, reduced motion | deletable |
| defence: guard shield and bar, chip, parry, dash | deletable |
| defence: Fire Blast leaves trails | deletable |
| defence: Classic never loads the defence view | keep: lazy-load wiring (real network request); arena-lazy-views.test.ts covers the chunk mount rules only |
| defence: reduced motion | deletable |
| defence: Q, E, touch Guard/Dash, guard break spoken, 0 listeners | keep: real keyboard and touch wiring, quit-to-menu teardown; the guard-break half (the flake) is deletable |

Assertion table (`spec:line | assertion | new home | notes`):

| spec:line | assertion | new home (test path:line) | notes |
| --- | --- | --- | --- |
| weather:77 | demo starts with no weather, empty badge, no particles | src/game/fx/weather-view.test.ts:161, :195 | |
| weather:79 | chip "WEATHER 0%" at the start | weather-view.test.ts:142; weather-fx.test.ts:116 | |
| weather:84 | R with an empty charge does not cast | src/core/sim/systems/arcade/weather-charge.test.ts:47 | |
| weather:88, :91 | chip "WEATHER 60%" fill 78; "WEATHER READY" fill 130 | weather-view.test.ts:142 (same numbers) | |
| weather:95 | Rain cast: RAIN 10, "Rain!", 28 particles | weather-rules.test.ts:123 (cast, 500 ticks); weather-view.test.ts:195, :231; weather-fx.test.ts:36 | |
| weather:96, :97 | Rain tints the sky; called line scales in above 1 | weather-fx.test.ts:138, :147; weather-view.test.ts:249 | |
| weather:98, :111 | live region speaks the Rain and enemy Sandstorm lines | weather-fx.test.ts:36 (both teams, every kind, "You/The enemy called X: ...") | |
| weather:101, :102 | after 120 ticks RAIN 8, line gone, bar shorter | weather-view.test.ts:219 | |
| weather:106 | team 1 Sandstorm replaces Rain: SAND 10, 32 particles | weather-rules.test.ts:224 (sim replace); weather-fx.test.ts:47; weather-view.test.ts:231 | |
| weather:112, :113, :116, :117 | Eclipse badge, line, expiry after 500 ticks, "The Eclipse is over." | weather-rules.test.ts:193; weather-view.test.ts:275; weather-fx.test.ts:58 | probe-only setup, no real cast |
| weather:118 | no page errors | page-level smoke, no unit equivalent | |
| weather:128, :129 | Classic never requests weather-view chunk, probe undefined | keep: lazy-load wiring | arena-lazy-views.test.ts:73 mounts chunks only with a HUD model |
| weather:133, :140 | reduced motion: no particles, callScale 1, tint steady 0.2 | weather-view.test.ts:298; weather-fx.test.ts:66, :138, :147 | |
| weather:148 | touch Weather button visible in Versus | src/game/app/touch-controls.dom.test.ts:172 (button list) | real visibility is wiring |
| weather:154 | AI calls Gale on its first free tick: GALE 10, 12 particles | src/core/agents/scripted-ai/arcade-weather-first-call.test.ts (new); arcade-smarter.test.ts:71; weather-view.test.ts:231 | new |
| weather:158-166 | weather boxes never overlap a status chip | src/game/fx/pop-lanes.test.ts:57 (clearOfChips); weather-view.test.ts:129 (chip box) | |
| weather:171-173 | R key replaces Gale with Sunshine (SUN 10) | arcade-bindings.test.ts:54 (X/weather bit), weather-rules.test.ts:224 | the key itself is wiring |
| weather:181 | AI casts Gale again after recharge | weather-charge.test.ts:59, :110 plus the new AI test | |
| weather:182-187 | touch button presses weather; Sunshine line | touch-controls.dom.test.ts:172; weather-fx.test.ts:36 | keep: wiring |
| weather:189-197 | pause, quit to menu, canvas and button removed, 0 listeners | weather-view.test.ts:335 (teardown 0 listeners) | keep: real quit-to-menu wiring |
| juice:71-75 | Classic hit flashes (wash), no numbers, no combo, no meter | views/character-view.test.ts:55, :94; fx/event-fx.test.ts:23; core combo.test.ts:61 (Classic has none: weather-charge.test.ts:119 style) | |
| juice:84-91 | wash fades softly then clears | views/character-view.test.ts:94 (hold, fade, 0) | |
| juice:99 | flash on a hit | event-fx-arcade.test.ts:13; character-view.test.ts:55 | |
| juice:101, :102 | at least one pop or number; numbers match digits (COUNTER) | event-fx.test.ts:32, :41; event-fx-arcade.test.ts:19 (number3=12sc) | |
| juice:103 | combo reads 2 or more | src/core/sim/systems/arcade/juice-charge-combo.test.ts (new); combo.test.ts:61 | new |
| juice:105, :106 | meter: attacker gains more than victim | juice-charge-combo.test.ts (new, exact floor(dealt*600/maxHp)); meter.test.ts:51, :61 | new |
| juice:108-111 | flash and numbers hold while paused | character-view.test.ts:55 ("holds while paused"); weather-view.test.ts:317 style view-time | |
| juice:122-127 | reduced motion keeps flash, numbers, combo, no shake | event-fx.test.ts:13, :23; event-fx-arcade.test.ts:37; character-view.test.ts:94 | probe `shaking()` read-out only |
| juice:140-167 | grey number never over pop, call-out or number (DMGNUM-1) | fx/pop-lanes-callout.test.ts:39; shock-view.test.ts:54; event-fx.test.ts:32 | |
| rounds:62, :63 | ROUND 1 banner, timer 90, won 0-0, scale above 1 | hud/round-announcer.test.ts:89, :185, :192; round-view.test.ts:90 | |
| rounds:66-71 | both hero names on cards | hud/round-cards.test.ts | |
| rounds:73-75 | FIGHT! banner, assertive "Fight!" | round-announcer.test.ts:89; round-sim-flow.test.ts (new, real sim) | |
| rounds:79-86 | FIGHT! gone by 0.6 s, timer counts fight (78-80 at 550) | round-announcer.test.ts:37, :192; sim timer: core round.test.ts:155 | |
| rounds:90-94 | K.O. PERFECT, band 0, "K.O. You knocked out the enemy. Perfect." | round-announcer.test.ts:89; round-sim-flow.test.ts (new) | band: round-parts.test.ts |
| rounds:96-98 | result PERFECT / YOU WIN ROUND 1, won 1-0, spoken line | round-announcer.test.ts:89; round-sim-flow.test.ts (new); round-result.test.ts:82 | |
| rounds:101-111 | result card holds, ROUND 2 starts, small banner on band | round-sim-flow.test.ts (new); round-announcer.test.ts; round-parts.test.ts | banner lanes: banner-lanes.test.ts |
| rounds:112-116 | 0 listeners, liveRegion removed after leaving | round-view.test.ts:90 ("tears down to 0 listeners") | keep: real hash navigation wiring |
| rounds:120-123 | Classic has no round HUD | round-view.test.ts:220; core round-match.test.ts:182 | |
| rounds:129-132 | reduced motion: scale 1, audio unlock | round-announcer.test.ts:185; round-view.test.ts:182 | |
| rounds:134-139 | double KO, ROUND 1 DRAW, 2-2 | round-sim-flow.test.ts (new); round-announcer.test.ts:108; round-match.test.ts:126 | |
| rounds:141-150 | SUDDEN DEATH banner, sting once, `SUDDEN nn` timer colour, spoken line, HP under 20 % | round-sim-flow.test.ts (new); round-announcer.test.ts:195, :212; round-match.test.ts:148 (10 % life) | sting audio count: no unit equivalent beyond sound-map cue tests |
| rounds:152-157 | banner holds through intro then FIGHT! | round-announcer.test.ts:212, :223 | |
| defence:106-108 | shields and bars cleared | defence-view.test.ts:10 | |
| defence:109-117 | guard shield, bar under 1000 while hit, bar stays after release | defence-view.test.ts:10, :27; core guard.test.ts:101 | |
| defence:118-121 | parry: rings, pop PARRY | defence-view.test.ts:87; defence-fx.test.ts:90; core guard-parry.test.ts:19 | |
| defence:122-126 | dash leaves afterimages | defence-view.test.ts:40; defence-fx.test.ts:69; core dash.test.ts | |
| defence:134-138 | Fire Blast leaves trails | defence-view.test.ts:63; defence-trail.test.ts | |
| defence:142-150 | Classic never requests defence-view | keep: lazy-load wiring | |
| defence:153-165 | reduced motion: no ghosts or trails, shield, bar, rings, pops stay | defence-view.test.ts:63; defence-fx.test.ts:118 | |
| defence:172-203 | Q guards, E dashes, touch Guard and Dash | arcade-bindings.test.ts:30; touch-controls.dom.test.ts:172 | keep: real key and pointer wiring |
| defence:206-224 | guard break after sustained Fire Blasts, spoken "Your guard broke." | defence-fx.test.ts:106, :192 (real duel breaks the guard); defence-lines.test.ts (new, exact words); core guard.test.ts:120 | the nightly flake lives here; deletable |
| defence:226-235 | pause, quit, 0 listeners, no page errors | defence-view.test.ts:180 (teardown) | keep: real quit-to-menu wiring |

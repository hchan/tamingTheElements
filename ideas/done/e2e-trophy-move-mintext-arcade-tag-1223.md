---
status: done
priority: high
class: process
added: 2026-12-23
---

# Move min-text-shots, arcade, arcade-tag assertions to unit tests

## Problem

Full e2e must fit 30 min (Testing Trophy). tests/e2e/min-text-shots.spec.ts (120 s), arcade.spec.ts (68 s) and arcade-tag.spec.ts (37 s)
check mostly view-model, text and constant facts that unit tests can pin. Every assertion was matched against real tests.

## Proposed fix

Reuse the earlier min-text-shots mapping (ideas/done/e2e-trophy-move-aura-pseudo3d-1223.md); map arcade and arcade-tag; add the two gaps
as one new dom test file. No spec is edited here (a deletion batch does that).

## Test

New: `src/game/app/arcade-picker-roster-touch.dom.test.ts` (24 heroes plus Empty in both race pulldowns, umbrel present; 10 touch buttons
in 2v2 with Tag, 11 in 3v3 with Tag 2). Literal expected values.

## Progress

- 2026-12-23 claimed; read the three specs, mapped every assertion, added the test.

## Outcome

Failing-without-code proof: removing umbrel from `arcadeRacesFor` fails the roster test (23 not 24); `TOUCH.slice(0, heroes + 3)` fails the
button test (9 not 10). Both restored by checkout. tests/repo/e2e-route-fetch-dirs.test.ts no longer names min-text-shots on this main.

### min-text-shots.spec.ts (four cases) - verdict: DELETABLE (keep nothing; the layout "fits / overlaps no control" checks are
the only uncovered part and are pixel layout, a candidate for the one responsive spec if the owner wants them)

| Assertion | Pinned by |
| --- | --- |
| a) sub-label `::after` >= 14 px at both viewports | tests/repo/menu-sub-label-min-text-css.test.ts:11 |
| a) content not `none` | tests/repo/min-text-shots-css-twin.test.ts:25 |
| a) sub-label inside its button | page-level layout, no unit pin |
| b) Online big-button sub-label >= 14 px | tests/repo/online-screen-min-text-css.test.ts:8 |
| c) first-run hint >= 14 px at 900x500 | tests/repo/min-text-shots-css-twin.test.ts:38-58 |
| c) hint overlaps no control | page-level layout |
| d) chat badge, count, note >= 14 px | tests/repo/chat-min-text-css.test.ts:22,25,28 |
| d) badge text fits | page-level layout |

### arcade.spec.ts - verdict: TRIM to one journey test ("Arcade Versus from the menu: a hit, a super with X, KO, round 2, results 2-0,
rematch, back to the menu; the save is untouched", the @smoke one); the rest deletable

| Assertion | Pinned by |
| --- | --- |
| touch buttons: 10 in 2v2, 11 in 3v3 | NEW src/game/app/arcade-picker-roster-touch.dom.test.ts (second test); ids and order src/game/app/touch-controls.dom.test.ts:171 |
| touch buttons never overlap the playfield | page-level layout (y 200..640 band of a real canvas) |
| menu is World Tour, Versus, Online, Settings, Help | src/ui/screens/main-menu-words.test.ts:8; tests/repo/player-words.test.ts:22 |
| #arcade opens the picker; no Settings Arcade toggle | wiring, covered by the journey test |
| picker lists 24 heroes plus Empty, umbrel present | NEW arcade-picker-roster-touch.dom.test.ts (first test) |
| Versus heading focused, axe audits | page-level (focus and axe on a real page); the journey test keeps the audits |
| a hit lowers the foe hp, super from X ends the match, round 2 resets hp, results Rounds 2-0 | sim rounds and hit tests in core (terrain-rounds.test.ts:20 for rounds); results text src/game/app/arcade-versus-flow.dom.test.ts:110,157; real run kept in the journey test |
| results focus on Rematch, Rematch starts a fresh arena, Quit to menu, 0 listeners, save byte-identical | wiring, kept in the journey test |
| 8-way aim arrow follows the held diagonal, turns back to the foe, Fire Blast hits | arrow placement src/game/fx/aim-view.test.ts:10, :74, :106; facing and hit are sim tests; the drawn pose is page-level (deletable) |
| touch Super button holds the super key | src/game/app/touch-controls.dom.test.ts:40 |
| Escape on results goes to the menu; Escape leaves the picker; save null | src/game/app/arcade-versus-flow.dom.test.ts:30,189 |

### arcade-tag.spec.ts - verdict: TRIM to one journey test ("2v2: team HUD, tag on 3 and the touch Tag button, KO entrance" in the
shared arena); the picker test and the results test are deletable

| Assertion | Pinned by |
| --- | --- |
| picker: Team first, partner disabled in 1v1, enabled in 2v2 | src/ui/screens/arcade-versus-form.dom.test.ts:40,108 |
| picker: hero pulldowns out of the Tab order | src/ui/screens/arcade-versus-roster.dom.test.ts:218 |
| partner equal to the lead is replaced; 2v2 shows `IN <lead>` and the partner on the bench | src/game/app/arcade-setup-tag.test.ts:17,29; src/game/hud/tag-view.test.ts:148 |
| HUD lines `IN x / BENCH y <glyph> 100% / TAG READY`, bench red life, `TAG n.ns`, `NO TAG`, `K.O.` | src/game/hud/tag-fx.test.ts:23,31,36; src/game/hud/tag-view.test.ts:148,164 |
| tag shows TAG!, one flash, call scale above 1, live line `Tag! Pax is in, Sindarosa rests.` | src/game/hud/tag-view.test.ts:164; src/game/hud/tag-fx.test.ts:46 |
| call sits over the head, under the top bar | src/game/hud/tag-fx.test.ts:195,198 |
| call and flash end, cooldown back to READY | src/game/hud/tag-view.test.ts:164 (FLASH_TICKS, CALL_TICKS); tag-fx.test.ts:36 |
| touch Tag button tags back | src/game/app/touch-controls.dom.test.ts:40 (press holds the key); the tag swap itself is src/core/agents/scripted-ai/arcade-tags.test.ts and the headless sim |
| KO entrance: `PAX IN!`, ko flag, announcement `Sindarosa is down. Pax steps in.` | src/game/hud/tag-view.test.ts:164; tag-fx.test.ts:46 |
| KO call at most 360 px, from 1.25x at most, inside 16 px of the edges, off the damage numbers | src/game/hud/tag-fx.test.ts:97-109 (callFit, CALL_KO_MAX_W); damage-number overlap is page-level |
| two rounds won: results name every hero (`Your team: ... % left ... knocked out`) | src/game/app/arcade-results-view.test.ts:77 |
| results buttons fit 720 px, canvas removed, Main Menu, 0 listeners, menu entries | page-level layout and teardown; src/game/hud/tag-view.test.ts:233 (listeners); main-menu-words.test.ts:8 |

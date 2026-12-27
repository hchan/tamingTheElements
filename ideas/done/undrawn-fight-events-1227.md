---
status: done
added: 2026-12-27
priority: high
class: visual
---

# Fight things the game never draws

The team fight play check found that the assist partner acted in the fight but was never drawn in the real game (fixed in team-fight-play-check-1227). Rules tests and drawing tests each passed on their own; nothing checked that the running game connects the two.

## Goal

List every live thing the fight rules put on the field or announce (entities, hazards, orbs, minions, status effects, events) and prove that the real fight scene draws or sounds each one. Fix the gaps players would notice, outside src/core.

## Acceptance

- A table in this file: rule output, where the running game shows it, proven or gap.
- A repo or unit test that fails when a new live event or entity kind has no presentation and no written exemption.
- Every player-visible gap fixed with a test that fails without the fix, or closed with a written reason.

## How "proven" was checked

"Proven" means the module named is in the run-time import closure of `scenes/Arena.ts` and the Arcade, Online and World Tour launchers, and is mounted or fed there. `tests/repo/presentation-coverage.test.ts` keeps that true. It is a code-path proof, not a picture of each row. Solo, 2v2, 3v3, World Tour and Online all run the same Arena scene and lazy views; Online differs only in never setting `yAssist` and in feeding events through `playOnce.fresh`.

## Entities and state read-outs

| Rule output | Where the running game shows it | Verdict |
| --- | --- | --- |
| character entity | `Arena` `drawCharacter`, `views/pose-layer` | proven (called assist partner: fixed in team-fight-play-check-1227) |
| projectile entity | `Arena` `drawProjectile`, pose layer, trails in `fx/defence-view` | proven |
| melee entity | `Arena` `drawMelee`, `fx/danger-view`, `fx/ability-motion-view` | proven |
| effect entity: super damage area (beam, vortex, quake rings, tidal wave) | nothing after the cut-in froze and ended | **gap, fixed**: `fx/super-area.ts` and `fx/super-area-view.ts` |
| effect entity: Vines, Capture | Classic only | not live |
| stage hazard | `fx/hazard-view` | proven |
| traps and lava pools | `fx/trap-view`, trap cues | proven |
| terrain patches, stage cover | `fx/terrain-view` | proven |
| weather, ambient weather | `fx/weather-fx`, `fx/ambient-weather-view`, `fx/ambient-overlays-view` | proven |
| element gems | `fx/gem-view`, `hud/gem-taken-view` | proven |
| magic orbs, hyper meter, combo counter, guard, round, bench, cooldowns | HUD | proven |
| statuses | chips from `hud/status-icons` (`status-labels.test.ts` covers every shown id), `fx/status-fx-view`, `fx/ability-aura-view` | proven; `ccWard`, `kindled`, `gnarlMark` are hidden on purpose |
| stun, root, freeze | `fx/cc-view`, rope and frost in `fx/defence-view` | proven |
| minions | none | dark (`MINIONS_ENABLED`) |

## Sim events (all 62)

| Event | Where shown | Verdict |
| --- | --- | --- |
| damage, hitConfirmed, hitStop | `fx/event-fx` numbers, sparks, hold; sounds | proven |
| guarded, parried, guardBroken, dashed, perfectDodge, chargeStarted, chargeEnded | `fx/defence-fx`, `fx/cc-fx`, pose layer, cues | proven |
| clash | `fx/clash-view`, cue | proven |
| superStarted | cut-in, cue, pose, super area | proven (area was the gap) |
| superEnded | ends the super area | proven |
| apocalypse | `fx/event-fx`, cue | proven |
| roundStarted, fight, ko, timeOver, roundEnded, matchEnded | round announcer and result, cues | proven |
| died, swapped, tagIn | pose layer, `hud/tag-view`, sounds | proven |
| recovered, snag, cleanse | `fx/cc-fx`, `fx/defence-fx`, `fx/cleanse-view` | proven |
| weatherChanged, weatherEnded | `fx/weather-fx`, cue | proven |
| terrainChanged, terrainSwap, patchEntered, patchLeft, projectileBlocked, blastBlocked, projectileDiverted | `fx/terrain-fx` | proven |
| patchHeal | `fx/heal-fx` pulses on the life rise | proven |
| trapPlaced, trapArmed, trapTriggered | cues; traps drawn from state | proven |
| elementalCast, otPulse | cues, pose, bench chips | proven |
| gemTaken | `hud/gem-taken-view`, cue | proven |
| hazardWarn, hazardStrike | cues; hazard drawn from state | proven |
| hazardHit | the strike is drawn and cued and the life bar drops | intentionally quiet (see below) |
| assistCalled, assistEnded | `fx/event-fx` | proven |
| assistCast | what the cast makes announces itself | intentionally silent |
| moved, blocked | positions read from state | intentionally silent |
| comboEnded, meterLevel, elementalEnded, otEnded | the counter, meter, effect or chip leaving the screen | intentionally silent |
| runStarted, runEnded | HUD Run box, the hero moving | intentionally silent |
| captured, captureFailed | sounds | Classic only |
| ccStarted, ccEnded, ccResisted | cues, `hud/cc-dr-tracker` | dark (`withCrowdControl`, only `?ff=cc`) |
| luminancePhase | none | dark (`LUMINANCE_SIM_ON`) |

## Gaps

- Fixed: every super's damage area was invisible once the cut-in ended (all heroes with a race super).
- Fixed: the hyper chain counter did not get the fighter's team, so the other side's super restarted your chain (`scenes/arena-fx.ts` now passes `teamOf`).
- Left: a hazard hit has no flash or number on the fighter it hits. The strike itself is drawn and heard.
- Left: online, a super predicted by rollback and then withdrawn sends no `superEnded`, so its area can stay up to the super's normal length. Not reproduced.

## Limits of the coverage test

It proves that something the fight loads reads the event, entity kind or read-out member, and that each `mount*` function of the fight folders is called. It cannot prove the drawing looks right, and a member with a common name can be matched by an unrelated reader.

## Outcome

Done 2026-12-27. The main gap (super damage areas never drawn) and the team-blind hyper chain counter are fixed; `tests/repo/presentation-coverage.test.ts` fails on a new live event or entity kind with neither a presentation nor an exemption. `src/game/fx/super-area.test.ts` pins the drawn boxes to the sim's and that the fight's defence view paints them. The two "Left" rows above stay open with their reasons.

Pictures, taken on the PC (local, not committed): `.scratch/shots/super-area-fiara-before.png` and `.scratch/shots/super-area-fiara-after.png`, with the same pair for cyclonius, rokcore and curomo. "Before" is this build with the new layer pushed behind the backdrop.

Art round (verdict super-area-1227, REVISE: flat fills and regular teeth): the areas are now painted textures on pooled tile sprites (`fx/super-area-paint.ts`, `-pictures.ts`, `-art.ts`), made at run time from the element's arena floor `bg:<element>` with stamps of the `cinderSprayLoop` and `hurlRockLoop` strips for fire and earth, clipped to the playfield, with a thin uneven rim at the box edge and the old plain fill when the art is missing. `src/game/fx/super-area-view.test.ts` pins clipping, reuse, fallback and teardown. New pictures: `.scratch/shots/super-area-<name>-painted.png`. Painting takes several frames' worth of time, so what the match's heroes can cast (partners too) is made ahead, a slice a frame from the round intro on, and the painted pixels are kept for a rematch; first show still builds on the spot if need be (`src/game/fx/super-area-art.test.ts`).


---
status: done
added: 2026-12-28
priority: medium
sim: yes
class: bug
---
# Effects add up to what they say, called partners aim at the foe and shot hit boxes lie along the flight.

One SIM_VERSION 191 batch, Arcade only. Classic goldens change only in the simVersion header.

## Files
`src/core/version.ts`
`src/ui/screens/signature-traps.ts`
`tests/repo/help-words-match-rules.test.ts`
`tests/repo/super-chain-one-lock.test.ts`
`docs/design/archon-magic.md`
`src/core/sim/view.ts`
`src/core/sim/systems/status.ts`
`src/core/sim/systems/debuffs.ts`
`src/core/sim/systems/melee.ts`
`src/core/sim/systems/movement.ts`
`src/core/sim/systems/projectile.ts`
`src/core/sim/systems/arcade/aim.ts`
`src/core/sim/systems/arcade/charge.ts`
`src/core/sim/systems/arcade/dash.ts`
`src/core/sim/systems/arcade/gem-earth-air.ts`
`src/core/sim/systems/arcade/gem-effects.ts`
`src/core/sim/systems/arcade/guard.ts`
`src/core/sim/systems/arcade/hit.ts`
`src/core/sim/systems/arcade/snag.ts`
`src/core/sim/systems/arcade/super.ts`
`src/core/sim/systems/arcade/trap.ts`
`src/core/agents/scripted-ai/arcade.ts`
`src/core/agents/scripted-ai/arcade-assist-call.ts`
`src/core/agents/scripted-ai/arcade-sharper.ts`
`src/core/sim/systems/arcade/shot-box-turn.test.ts`
`src/core/sim/systems/arcade/status-bugs.test.ts`
`src/core/sim/systems/arcade/status-pairs.test.ts`
`src/core/sim/systems/arcade/defence-rules.test.ts`
`src/core/sim/systems/arcade/gem-quake-immune.test.ts`
`src/core/sim/systems/arcade/no-endless-lock.test.ts`
`src/core/sim/systems/arcade/trap-leech.test.ts`
`src/core/sim/systems/arcade/aim.test.ts`
`src/core/sim/systems/arcade/meter.test.ts`
`src/core/sim/systems/arcade/support-cleanse.test.ts`
`src/core/sim/systems/debuffs-audit-1218q.test.ts`
`src/core/sim/systems/debuffs-more.test.ts`
`src/core/sim/systems/debuffs-mutation-1218by.test.ts`
`src/core/sim/clock.test.ts`
`src/core/agents/scripted-ai/arcade-assist-aim.test.ts`
`src/core/agents/scripted-ai/arcade-tag-assisting.test.ts`
`src/core/agents/scripted-ai/arcade-footsies-match.test.ts`
`src/core/agents/scripted-ai/arcade-moth.test.ts`
`src/core/agents/scripted-ai/arcade-tags.test.ts`
`tests/repo/fun-metrics.test.ts`
`tests/repo/tools-sim-fun-report-audit-1218x.test.ts`
`tests/repo/tools-sim-ability-usage-audit-1218x.test.ts`
`tests/repo/docs-claims-batch-12-1218.test.ts`
`tests/fixtures/replays/arcade-1v1.replay.json`
`tests/fixtures/replays/arcade-assist.replay.json`
`tests/fixtures/replays/arcade-cc.replay.json`
`tests/fixtures/replays/arcade-elemental.replay.json`
`tests/fixtures/replays/arcade-magic.replay.json`
`tests/fixtures/replays/arcade-moves.replay.json`
`tests/fixtures/replays/arcade-ot.replay.json`
`tests/fixtures/replays/arcade-roster24-b1.replay.json`
`tests/fixtures/replays/arcade-roster24-b2.replay.json`
`tests/fixtures/replays/arcade-roster24-b3.replay.json`
`tests/fixtures/replays/arcade-run.replay.json`
`tests/fixtures/replays/arcade-tag.replay.json`
`tests/fixtures/replays/arcade-tag3.replay.json`
`tests/fixtures/replays/arcade-traps.replay.json`
`tests/fixtures/replays/arcade-weather.replay.json`
`tests/fixtures/replays/random-2v2-ch3.replay.json`
`tests/fixtures/replays/random-vs-random.replay.json`
`docs/BALANCE.md`
`docs/DETERMINISM.md`
`docs/FUN-DESIGN.md`
- `ideas/done/presses-camera-and-objectives-1228.md`
- `src/game/app/arcade-setup.ts`
- `src/game/app/arcade-replay-kept.test.ts`
- `ideas/done/recorded-fights-listed-1228.md`
- `src/game/hud/hud-status-chips.ts`
- `src/game/hud/hud-status-chips.test.ts`
- `src/game/fx/gem-view.ts`
- `src/game/fx/gem-view.test.ts`
- `src/game/hud/bench-heal-ready.ts`
- `src/game/hud/bench-heal-ready.test.ts`
- `src/game/hud/hud-portraits.ts`
- `src/game/hud/hud-portraits-support.test.ts`
- `ideas/done/gems-and-orbs-shown-true-1228.md`
- `ideas/done/notices-and-questions-1228.md`
- `src/game/app/board-save.test.ts`
- `src/game/app/board-save.ts`
- `src/game/app/flow-screens.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/new-game-asks.dom.test.ts`
- `src/game/app/notice-banner.dom.test.ts`
- `src/game/app/notice-banner.ts`
- `src/game/app/tour-cards.dom.test.ts`
- `src/game/app/tour-cards.ts`
- `src/ui/in-page-dialog.dom.test.ts`
- `src/ui/in-page-dialog.ts`
- `src/ui/screens/guide-lazy.dom.test.ts`
- `src/ui/screens/guide-lazy.ts`
- `src/ui/screens/settings-import.dom.test.ts`
- `src/ui/screens/settings-start-over.dom.test.ts`
- `src/ui/screens/settings.dom.test.ts`
- `src/ui/screens/settings.ts`
- `src/game/fx/ability-aura.ts`
- `src/game/fx/ability-aura.test.ts`
- `src/game/fx/ability-motion-view.ts`
- `src/game/fx/ability-motion-view.test.ts`
- `src/game/fx/trap-fx.ts`
- `src/game/fx/trap-fx.test.ts`
- `src/game/fx/trap-view.ts`
- `src/game/fx/trap-view.test.ts`
- `src/game/views/projectile-view.ts`
- `src/game/views/projectile-view.test.ts`
- `src/game/views/fx-draw-tweaks.ts`
- `src/game/views/fx-draw-tweaks.test.ts`
- `src/game/views/fx-draw-seam.test.ts`
- `tests/repo/trap-ring-reach-pins-sim.test.ts`
- `ideas/done/moves-hit-where-they-look-1228.md`
- `src/game/fx/defence-fx.ts`
- `src/game/fx/defence-fx.test.ts`
- `src/game/fx/defence-view.ts`
- `src/game/fx/defence-view.test.ts`
- `src/game/fx/defence-view-rig.ts`
- `ideas/done/defending-works-as-shown-1228.md`
- `src/game/fx/arena-camera.ts`
- `src/game/fx/arena-camera.test.ts`
- `src/game/fx/arena-pan.ts`
- `src/game/fx/arena-pan.test.ts`
- `src/game/fx/arena-pan.framing.test.ts`
- `src/game/fx/camera-shake.ts`
- `docs/ARCHITECTURE.md`
- `ideas/done/camera-keeps-the-fight-in-view-1228.md`
- `src/ui/screens/objectives.ts`
- `src/ui/screens/titles.ts`
- `src/game/app/flow-battle.dom.test.ts`
- `src/ui/screens/titles.test.ts`
- `src/ui/screens/titles-audit-1218aa.test.ts`
- `ideas/done/objectives-tick-when-earned-1228.md`
- `src/game/input/press-queue.ts`
- `src/game/app/solo-second-pad-testkit.ts`
- `src/game/input/keyboard-agent.ts`
- `src/game/input/every-press.test.ts`
- `ideas/done/every-press-counts-1228.md`
- `tests/repo/no-dom-imports-in-tests.test.ts`
- `src/game/fx/defence-draw.ts`
- `src/game/fx/defence-draw.test.ts`
- `ideas/done/effects-add-up-and-partners-aim-1228.md`
- `tools/ci/gate.ts`
- `tests/repo/gate-full-lint-no-cache.test.ts`

## Outcome
Fixed in SIM_VERSION 191.

- Status stacking: armour stops at 75%, a second Fade lasts its own time, slows and boosts give back exactly what they
  took, a Bubble guard takes the effects riding on the hit and venom halves lifesteal and draining Supers. Tests:
  `src/core/sim/systems/arcade/status-bugs.test.ts`, `src/core/sim/systems/arcade/status-pairs.test.ts` and
  `src/core/sim/systems/arcade/trap-leech.test.ts`.
- Partner calls: the computer calls only with its aim on the foe and does not press Tag while its partner is on screen.
  Tests: `src/core/agents/scripted-ai/arcade-assist-aim.test.ts` and `src/core/agents/scripted-ai/arcade-tag-assisting.test.ts`.
- Shot boxes: an upright or diagonal shot's box lies along its flight. Test: `src/core/sim/systems/arcade/shot-box-turn.test.ts`.
- Defence, carried here from the idea defending-works-as-shown-1228 (its own file ships elsewhere): parrying a partner's
  swing does not stun the point hero, a parried Snag does not root and a held guard stops the Brine Leech latch and the
  Lava Crack drip. Test: `src/core/sim/systems/arcade/defence-rules.test.ts`.
- Help words for the Brine Leech and Lava Crack now name the held guard. Test: `tests/repo/help-words-match-rules.test.ts`.
- Quake step obeys the stun-immune window (no-endless-locks-1228). Test: `src/core/sim/systems/arcade/gem-quake-immune.test.ts`.

The new behaviour was not measured for balance, and no baseline was recorded. The render view reports `drawW` and
`drawH` (the picture size of a turned shot), and `src/game/views/projectile-view.ts` must read them; until it does, upright
and diagonal shots are drawn at the wrong size and `tests/repo/presentation-coverage.test.ts` is red.

## Review
No Blocker. The one Major (the renderer ignored the eastward size) is fixed with a test. One Minor fixed: one more slow could make a slow hero faster. Accepted Minors: a shot fired straight up within a few px of the top wall, or left at the left wall, ends before its hit test; steering does not turn a shot's box (no ability that ships steers); the test helper `tideSlow` copies the Super's slow formula.

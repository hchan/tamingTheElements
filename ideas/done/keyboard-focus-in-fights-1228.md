---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Keys, mouse buttons and slow pages never spoil a fight, heroes and shots stay inside the arena, and fights, saves and defeats read right at any frame rate and zoom

## Findings

From reading the fight input, the Tab wrap and the pause dialog (to be proven by dom tests):

- A bare Tab in a live fight is Run, but the Tab wrap also moves focus to the first button, so the next Space or Enter attack
  presses it (full screen, a Training row, Skip practice, the Online match menu).
- With any button focused in a fight, Space and Enter press it and also make the hero act.
- After pause and resume in a local fight, focus went back to the button that had it, so the next attack paused again.
- Online: the match menu icon kept focus when closed with a key, so the next attack press opened the menu again.

## Files

- src/game/input/keyboard-agent.ts
- src/ui/tab-wrap.ts
- src/game/a11y/pause-dialog.ts
- src/game/app/online-quick-view.ts
- src/game/app/fight-keyboard-focus.dom.test.ts
- docs/ACCESSIBILITY.md
- `src/game/app/join-in-screen.ts`
- `tests/repo/builder-gate-collect.test.ts`
- `src/ui/screens/loading-page.ts`
- `src/ui/screens/loading-page.dom.test.ts`
- `src/ui/screens/guide-lazy.ts`
- `src/ui/screens/guide-lazy.dom.test.ts`
- `src/game/app/lazy-screen.ts`
- `src/game/app/lazy-screen.test.ts`
- `src/game/app/main.ts`
- `src/game/app/training.ts`
- `src/game/app/training-slow-load.dom.test.ts`
- `src/game/boot/game-guard.ts`
- `src/game/boot/game-guard.dom.test.ts`
- `ideas/done/slow-downloads-1228.md`
- `src/core/board/board-ai.ts`
- `src/game/app/board-ai-turn.ts`
- `src/core/board/board-ai-hard.test.ts`
- `ideas/done/board-hard-moves-stronger.md`
- `src/game/app/board-ai-turn.test.ts`
- `src/game/app/chosen-level-reaches-every-hero.test.ts`
- `ideas/done/chosen-difficulty-is-used-1228.md`
- `src/game/app/board-controller.ts`
- `src/game/app/board-frame.ts`
- `src/game/app/board-keys.ts`
- `src/game/app/board-lines.ts`
- `src/game/scenes/Board.ts`
- `src/game/scenes/board-scene-testkit.ts`
- `src/game/scenes/board-scene-keyboard.dom.test.ts`
- `src/game/scenes/board-scene.dom.test.ts`
- `src/game/scenes/board-scene-end.dom.test.ts`
- `ideas/done/board-keyboard-only-1228.md`
- `src/game/app/replay-share.ts`
- `src/game/app/replay-viewer.ts`
- `src/game/app/replay-share.test.ts`
- `src/game/app/replay-viewer-recent.dom.test.ts`
- `ideas/done/copy-share-import-tell-the-truth-1228.md`
- `src/game/app/join-in-keys.ts`
- `src/ui/screens/roster-view.ts`
- `src/game/app/first-run-hint.ts`
- `ideas/done/two-players-one-computer-1228.md`
- `ideas/done/fight-focus-join-in-and-training-tab-1228.md`
- `src/core/sim/systems/arcade/ambient-weather-step.ts`
- `src/core/sim/systems/arcade/assist.ts`
- `src/core/sim/systems/arcade/gem-effects.ts`
- `src/core/sim/systems/arcade/gems.ts`
- `src/core/sim/systems/arcade/over-time.ts`
- `src/core/sim/systems/arcade/weather-effect.test.ts`
- `src/core/sim/systems/arcade/weather-wind.test.ts`
- `src/core/sim/systems/melee.ts`
- `src/core/sim/systems/projectile.ts`
- `src/core/sim/systems/swap.ts`
- `src/core/sim/arena-limits.test.ts`
- `src/core/version.ts`
- `src/core/agents/scripted-ai/arcade-tags.test.ts`
- `tests/repo/docs-claims-batch-12-1218.test.ts`
- `tests/repo/fun-metrics.test.ts`
- `tests/repo/tools-sim-fun-report-audit-1218x.test.ts`
- `docs/ARCHITECTURE.md`
- `docs/DETERMINISM.md`
- `docs/design/archon-magic.md`
- `docs/design/delayed-hyper.md`
- `ideas/done/nothing-leaves-the-arena-1228.md`
- `tests/fixtures/replays/arcade-1v1.replay.json`
- `tests/fixtures/replays/arcade-assist.replay.json`
- `tests/fixtures/replays/arcade-cc.replay.json`
- `tests/fixtures/replays/arcade-elemental.replay.json`
- `tests/fixtures/replays/arcade-magic.replay.json`
- `tests/fixtures/replays/arcade-moves.replay.json`
- `tests/fixtures/replays/arcade-ot.replay.json`
- `tests/fixtures/replays/arcade-roster24-b1.replay.json`
- `tests/fixtures/replays/arcade-roster24-b2.replay.json`
- `tests/fixtures/replays/arcade-roster24-b3.replay.json`
- `tests/fixtures/replays/arcade-run.replay.json`
- `tests/fixtures/replays/arcade-tag.replay.json`
- `tests/fixtures/replays/arcade-tag3.replay.json`
- `tests/fixtures/replays/arcade-traps.replay.json`
- `tests/fixtures/replays/arcade-weather.replay.json`
- `tests/fixtures/replays/random-2v2-ch3.replay.json`
- `tests/fixtures/replays/random-vs-random.replay.json`

## Outcome

A bare Tab that runs no longer moves focus. Space and Enter on a focused fight control press it and do not attack. Resume in
a local fight leaves the keys with the fight, and so does closing the Online match menu. Test:
`src/game/app/fight-keyboard-focus.dom.test.ts` (seen failing without each fix). Not run in a real browser. Follow-up:
`fight-focus-join-in-and-training-tab-1228`.

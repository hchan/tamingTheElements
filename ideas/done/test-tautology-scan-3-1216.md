---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 3

Scope: src/game and src/ui files not touched in passes 1 and 2. Weak assertions replaced with values.

| file | fix |
|---|---|
| src/game/fx/trap-fx.test.ts | trap words match a capitalised-word pattern, not `toBeTruthy` |
| src/game/hud/gem-buff-chip.test.ts | chip words match `^[A-Z]{4,}$`, not `toBeDefined` |
| src/game/platform/input/bindings.test.ts | `bindingsToSave` asserts the saved left list and `_v` |
| src/game/app/arcade-setup-assist.test.ts | default `yAssist` is `false`, not falsy |
| src/ui/screens/settings-touch.dom.test.ts | radio label text matches `^(Size\|Side): \S` |
| src/game/fx/element-colors.test.ts | colours are numbers |
| src/game/fx/cutin-gate.test.ts | native facing is -1, 0 or 1 |
| src/game/scenes/arena-match-end.test.ts | timed-out outcome `toEqual({ over: undefined })` |

Proved red by temporary mutation: a trap word emptied, a chip word shortened, the saved `_v` emptied, a radio label emptied. The arena-match-end change is a tightening only (`toEqual` ignores undefined keys; not proved red).

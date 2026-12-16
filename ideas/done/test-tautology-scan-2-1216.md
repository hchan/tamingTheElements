---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 2

Scope: src/game, src/ui, tests/repo files pass 1 did not touch. Lone `toBeDefined`/`toBeTruthy` and always-true range checks replaced with values.

| file | fix |
|---|---|
| src/game/fx/int-hash.test.ts | `fmix32(-1)` asserts 2180083513, not `>= 0` |
| src/game/fx/grim-fx.test.ts | hash01 over 50 inputs must give 50 distinct values (range + self-compare passed for a constant) |
| src/game/fx/ambient-weather-view-state.test.ts | mounted state asserts `clear` |
| src/game/fx/idle-aura-view-state.test.ts | surviving scene asserts `reduced === false` |
| src/game/fx/hyalia-zephra-abyssor-fx.test.ts | first frame asserts 10 motes |
| src/ui/screens/assist-label.test.ts | label must match `^Assist: \S` |
| src/ui/screens/character-details.dom.test.ts | retry button text is `Retry` |
| tests/repo/e2e-route-stale-job-id.test.ts | job id must match `^\S+$` (two places) |

Proved red by temporary mutation: int-hash finaliser shift, assist label text, hash01 narrowed to 8 values.

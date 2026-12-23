---
status: done
added: 2026-12-23
priority: high
class: chore
Sim: no
---

# e2e: blind-step known-quiet ticks, poll coarser (generalise the hazard-spec fix)

The hazard specs went 272 s -> 86 s by stepping known-quiet ticks in one call and polling at a stride the event cannot slip through. Same pattern elsewhere: a poll costs 1-2 animation frames (about 1 s each under SwiftShader).

## Ranked candidates (polls x frame waits per test, worst case)

1. `tests/e2e/ambient-overlays.spec.ts` storm lightning: up to 400 polls x (step 2 + 1 frame). A flash lasts FLASH_TICKS (6, src/game/fx/ambient-overlays.ts), so stride 6 cannot skip one. FIXING.
2. `tests/e2e/terrain-chips-water.spec.ts` second test: 28 chunks x (stepLive 5 + 2 frames) after the chips show, then up to 80 before. The 28 are pure waiting (140 ticks): one stepLive(140). FIXING.
3. `tests/e2e/weather-d5-badge.spec.ts` `intoCrossfade` (2 tests): up to 30 polls x (step 25 + 1 frame) while clear. The crossfade lasts AMBIENT_CROSSFADE_TICKS (150, pinned in ambient-weather-more.test.ts), so stride 50 while clear still lands below blend 500. FIXING.
4. `fx-hurl-hoof-visibility.spec.ts` (38 per-tick polls x 2 frames): NOT changed; the view needs a frame per tick to see the cast (spec header), blind stepping would change the shots.
5. `hit-feel-capture.spec.ts`: per-tick trace is the assertion; not changeable.
6. `light-cycle.spec.ts`: 70 steps with no frame wait; already cheap.

## Outcome

Changed 3 specs (assertions untouched); unit pin added in src/game/fx/ambient-overlays.test.ts (FLASH_TICKS is 6). PC short lane, same three specs run together before (job raw-20261223-080013-short-87c35a, 11 passed, 5m33s) and after (job raw-20261223-080816-short-7ccb8b, 11 passed, 5m51s; the PC was busy, untouched tests ran 1-7 s slower in the after run):

| test | before | after |
| --- | --- | --- |
| terrain-chips-water: chips clear ... 140 ticks after they first show | 53.4 s | 29.5 s |
| weather-d5-badge: SKY badge fade (fades in) | 21.6 s | 19.8 s |
| weather-d5-badge: reduced motion | 35.9 s | 29.8 s |
| ambient-overlays: storm lightning flashes | 14.0 s | 23.3 s (not faster: the run was loaded, fire-stage test 16.0 -> 22.7 s untouched; rerun owed) |

Not changed, with reasons: fx-hurl-hoof-visibility (a frame per tick is the point of the spec), hit-feel-capture (per-tick trace is the assertion), light-cycle (no frame wait per step).

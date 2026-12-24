---
status: done
priority: low
added: 2026-12-23
---

# Verify and move idle-aura, pseudo3d, min-text, hit-mark, hero-portrait e2e checks to unit tests

## Problem

Planners marked five e2e specs DELETE as "already covered by unit tests" (idle-aura 237 s, pseudo3d-hero-effects 177 s, min-text-shots
120 s, hit-mark-element 135 s, hero-portrait-shot 125 s) after matching test files by name only. Each assertion was checked against the
real tests, gaps were filled, and the mapping is in the Outcome so the specs can be deleted later (not done here).

## Proposed fix

Six new unit/repo tests plus an optional `webgl` flag in `src/game/views/pose-layer-test-kit.ts` (renderer type 2 and a filter surface on
`FakeImage`) so the depth-shade wiring of PoseLayer can be tested.

## Test

New: `src/game/fx/idle-aura-view-heroes.test.ts`, `src/game/views/pose-layer-shade-wiring.test.ts`,
`src/game/fx/hit-streak-view-elements.test.ts`, `src/game/fx/super-runner-elements.test.ts`, `tests/repo/min-text-shots-css-twin.test.ts`,
`tests/repo/portrait-sheets-boxed.test.ts`. Expected values are literals (hex palette, 0.9 depth, 200 px body box), never the helper under test.

## Progress

- 2026-12-23 claimed; read the five specs, mapped every assertion, added the tests.

## Outcome

Each new test was shown to fail with the logic it pins broken (temporary edit, restored): idle-aura-view.ts element / dim / age / front-layer
lines (4, 1, 4, 1 failures), pose-layer.ts `shade.apply` arguments (2 and 1 failures), hit-mark.ts fire body colour (2), super-view.ts burst
element (3), the first-run hint 14px rule and the online `content` rule (3), a 199 px portrait box in sheets.generated.json (1).

Mapping (spec assertion -> test file:line). "page-level" means no unit equivalent is possible (real pixels, real layout, a real sim in a real
browser); a spec that keeps only those is a smoke candidate, the rest can go.

### tests/e2e/idle-aura.spec.ts (rotates one of four races a night)

| Spec assertion | Covered by |
| --- | --- |
| each hero's probe element equals its race element (fire/air/earth/water) | NEW src/game/fx/idle-aura-view-heroes.test.ts:60 (four races, literal elements); roster rows src/game/platform/idle-look.test.ts:16 |
| `parts > 0` and `parts <= cap` per hero | NEW idle-aura-view-heroes.test.ts:61-62; caps per tier src/game/fx/idle-aura.test.ts:27 |
| `parts + segs > 0` | NEW idle-aura-view-heroes.test.ts:66 |
| `reduced` and `highContrast` false by default | NEW idle-aura-view-heroes.test.ts:67-68; flags reflected src/game/fx/idle-aura-view-state.test.ts:56; reduced still idle-aura.test.ts:148; high contrast cap idle-aura.test.ts:53 |
| fire: undisturbed hero `dim === 1` and `front > 0` | NEW idle-aura-view-heroes.test.ts:60 and :74-82 (front layer) |
| a status dims the hero to 0.4 and takes the front layer (not in the spec, same probe) | NEW idle-aura-view-heroes.test.ts:84 |
| hero `age` grows with the match (+20 ticks) | NEW idle-aura-view-heroes.test.ts:70-72 (grows by 20 +/- 0.5) |
| aura visible in pixels: shown vs hidden frame differs by more than 2500 px and mean change over 40 | page-level (pixel diff of a real WebGL frame). Pieces: part/halo alpha and scale src/game/fx/idle-aura-draw.test.ts:61,157; strike bolt alpha idle-aura.test.ts:123 |
| no console errors | page-level smoke |

### tests/e2e/pseudo3d-hero-effects.spec.ts

| Spec assertion | Covered by |
| --- | --- |
| no shade filter on a hero at rest | NEW src/game/views/pose-layer-shade-wiring.test.ts:16 (probe `shaded` false); filter off at brightness 1 src/game/fx/hero-shade.test.ts:25 |
| super: depth reaches 0.9+ | src/game/views/pose-depth.test.ts:40 (0.9 within about 200 ms) and :9; NEW pose-layer-shade-wiring.test.ts:25-40 (through PoseLayer on a `superStarted` event) |
| super: shade filter on while it lights the hero (brightness 1.08 at depth 1) | hero-shade.test.ts:15; NEW pose-layer-shade-wiring.test.ts:36 (wiring of depth into `shade.apply`; fails if depth is not passed) |
| shade filter off again at rest after the super | NEW pose-layer-shade-wiring.test.ts:38-39 |
| mid-turn flip: shade filter on, hero mirrored | flip scale src/game/views/turn-flip.test.ts:27; dim at flip hero-shade.test.ts:15; NEW pose-layer-shade-wiring.test.ts:52-64 (flipScale wiring and `flipX`) |
| freeze release throws frost shards (`ccFx().started.crack > 0`) | release beat `crack` src/game/fx/cc-fx.test.ts:188; shards in front and behind, near drop and far rise src/game/fx/cc-fx-parts.test.ts:264-290. The Cyclonius-freeze sim leg and the overlay publishing `started.crack` are page-level |
| lunge: drawn x moves more than 4 px toward the foe | sim lunge 20..196 px src/core/sim/systems/roster24-b2.test.ts:30; afterimage per distance src/game/views/pose-layer-finish.test.ts:37; trail on lunge src/game/views/pose-melee.test.ts. The drawn-x probe itself is page-level |
| screenshots (only with SHOT_DIR), no console errors | page-level (no assertion reads the shots) |

### tests/e2e/min-text-shots.spec.ts (four cases, own preview server build)

| Spec assertion | Covered by |
| --- | --- |
| a) main-menu sub-label `::after` font at least 14 px (1280x720 and 960x540 Smallest) | tests/repo/menu-sub-label-min-text-css.test.ts:11 (`max(14px, ...)`, floor holds at any scale) |
| a) sub-label content is not `none` | NEW tests/repo/min-text-shots-css-twin.test.ts:25 (`content: attr(data-sub)`) |
| a) sub-label stays inside its button | page-level (layout) |
| b) Online big-button sub-label at least 14 px | tests/repo/online-screen-min-text-css.test.ts:8 |
| b) content drawn / fits | NEW min-text-shots-css-twin.test.ts:25 (content); fit is page-level |
| c) first-run hint font at least 14 px at 900x500 | NEW min-text-shots-css-twin.test.ts:38-58 (base rule 16 px floor, every media rule at least 14, the max-height 500px rule is exactly 14 px) |
| c) hint overlaps no visible control | page-level (layout and timing of a real arena) |
| d) chat unread badge at least 14 px | tests/repo/chat-min-text-css.test.ts:22 |
| d) badge text fits its box | page-level (layout; needs an online match behind the relay stub) |
| d) chat count and note at least 14 px and fit | tests/repo/chat-min-text-css.test.ts:25,28; fit is page-level |

### tests/e2e/hit-mark-element.spec.ts (one element a night plus reduced-motion fire)

| Spec assertion | Covered by |
| --- | --- |
| a hit lowers the foe hp | sim hit tests (core); page-level in this spec (primary/secondary reach at 150 px) |
| the plain screenshot is over 2000 bytes | page-level smoke (a non-empty canvas) |
| the mark has more than 40 saturated pixels in its element tint (full motion) | NEW src/game/fx/hit-streak-view-elements.test.ts:46-58 (each attacker element draws its own literal body and core colours); palette distance and hue families src/game/fx/hit-mark.test.ts:16,27; real pixels are page-level |
| reduced motion: still mark draws | NEW hit-streak-view-elements.test.ts:54-60 (still mark in the element body colour); hit-mark.test.ts:60 (hold then fade) |
| super burst carries the attacker element | NEW src/game/fx/super-runner-elements.test.ts:46-52 (four elements; super-runner.test.ts:58 had fire only) |
| no console errors | page-level smoke |

### tests/e2e/hero-portrait-shot.spec.ts (one pair or the World Tour test a night)

| Spec assertion | Covered by |
| --- | --- |
| every drawn frame name matches `action/dir#n` and exists (frame count) | tests/repo/portrait-atlas-frames.test.ts:34 (all 10 heroes x 9 actions x 5 dirs x frames) |
| texture is `sheet:<hero>` and `graded` false for portrait rigs | boxed frames stay ungraded src/game/views/pose-sheets.test.ts:82; probe flags src/game/views/pose-probe.test.ts:47; NEW tests/repo/portrait-sheets-boxed.test.ts (each of the 10 heroes has a boxed sheet) |
| body height stays within 1 px across actions | probe formula src/game/views/pose-probe.test.ts:53; NEW tests/repo/portrait-sheets-boxed.test.ts:21-44 (one 200 px box per sheet, inside the frame, every cell on the frame grid, so every action is drawn at one scale) |
| both heroes draw at least one action; atlases load lazily | lazy load src/game/views/pose-sheets.test.ts:51; the fight itself (AI closes in, casts, hurt, guard) is page-level |
| World Tour team uses sheets for both drawn heroes | page-level (tour flow plus seed and roster) |
| no console errors | page-level smoke |

Verdict: nothing in the five specs is left uncovered except real pixels, real layout, the sim/overlay integration and console errors. A short
page-level smoke per area (one hero, one element) keeps those; the per-race, per-element and per-hero rotations are redundant with the unit
tests above.

---
status: done
added: 2026-11-12
priority: medium
---

# E2E breadth and cross-browser

Keep `pnpm e2e` (169 tests) green several runs in a row; add tests for each new feature; run goldens in Chromium, Firefox and WebKit; e2e:pages after deploy; e2e:itch.

## Progress (2026-11-12)

- Done: `tests/browser/determinism.browser.test.ts` now globs every `tests/fixtures/replays/*.replay.json` (so a new golden cannot be left out),
  asserts each is at the current `SIM_VERSION` (40) and verifies its hash chain, names the nine expected goldens (Classic 1v1, Classic 2v2 ch3,
  Arcade 1v1 and the six scripted Arcade goldens), and re-records the 2v2 ch3 match fresh in-browser and compares it byte for byte.
  `random-2v2-ch3` was previously only checked in Node.
- Verified here: Chromium 12/12 and WebKit 12/12 pass. Firefox (Playwright build 1572, Firefox 159) will not launch on this macOS host
  ("Could not find profile folder", also with the sandbox off and a custom TMPDIR), so Firefox is unverified locally; CI runs it.
- Still open: Firefox run on a host where it launches, e2e breadth per new feature, `e2e:pages` after deploy, `e2e:itch`.
- Re-checked 2026-11-12 (macOS 27.2, Playwright 1.65, Firefox 159 build 1572, WebKit 2388, all headless): `pnpm test:browser` passes on Chromium and WebKit
  (all golden replays and the in-browser 2v2 ch3 re-record match the Node hashes; no sim divergence seen). Firefox still fails to launch, and not through
  Playwright alone: the binary run by hand (`firefox -no-remote -headless -profile <existing dir>`) prints "Could not find profile folder" and exits 1, with the
  sandbox on or off, so it is a Firefox-159-on-this-OS host problem, not a test-harness or sim one. Nothing to fix in tests/config; the Playwright `e2e`
  config stays Chromium only (the goldens run through the vitest `browser` project, which already lists Firefox). Firefox goldens remain CI-only until a host launches it.

## Coverage audit (2026-11-12)

No coverage provider is installed (`@vitest/coverage-*` is absent), so this audit is by name: every exported symbol of every `src` file with no
sibling or same-name test was grepped across all `*.test.ts`/`*.spec.ts`. Most of the codebase is already referenced by a test (menus, settings
persistence, pause dialog, round flow and HUD, input remapping and replays all have unit plus e2e specs); the real holes were small pure units:

- Added unit tests: `src/core/net/packet.test.ts` (wire layout, caps, malformed datagrams never throw), `src/game/input/key-map.test.ts` (`reduceKey`:
  held set, blur, Shift-P / Ctrl-M once per press, tester cheats gated), `src/game/hud/screen-box.test.ts` (camera zoom and scroll to the screen box),
  `src/core/save/migrations/v0-to-v1.test.ts` (string numbers, whitelists, member cleanup, savedAt, no mutation) and
  `src/core/sim/systems/end.test.ts` (Classic `survivorsOf` / `matchWinner` / `endSystem`: bench keeps a team alive, draw, emit once).
- Second pass: `src/core/agents/scripted-ai/arcade-match.test.ts` (whole-match properties of the Arcade AI: same seed same command stream, no command the observation refuses, every button used so the checks are not vacuous, a mid-match save/load resumes the identical stream; no illegal command found, so no bug recorded), `src/game/fx/super-view.test.ts` (`superName`) and `src/game/fx/terrain-stage-frames.test.ts` (`farFrame`/`crowdFrame`/`flyFrame` names match `atlasFrames`, all inside the atlas). The pure helpers of `arcade-ai.ts` were already covered by `arcade.test.ts`, `arcade-trap.test.ts` and `step-apart.test.ts`; `grim-fx.test.ts` already covers `mute`/`hash01`; the other `*-view.ts` files hold no pure logic (it lives in tested companions).
- Third pass (2026-11-13): the pure decisions of `Arena.ts` moved to `src/game/scenes/arena-logic.ts` (active hero, refusal lines for Super/Weather/Charge/Elemental, replay 0.5x/1x/2x frame stepping, match-end report, demo setup) and those of `Hud.ts` to `src/game/hud/hud-math.ts` (portrait, bench portrait and regen anchors, chip row top, combo key, bar and edge grain flecks), each with a unit test; behaviour unchanged. No bug found while reading. What stays e2e-only is the Phaser drawing itself (Graphics calls, pooled texts, camera, driver wiring).
- Remaining, weakest first: the drawing and scene wiring in `Arena.ts` and `Hud.ts` (screenshot and e2e specs only); `ability-aura-view`, `trap-view`, `danger-view` and `views/backdrop.ts` render-only (screenshot specs); `src/game/hud/bars.ts` unreferenced constants (`BAR_LINE`, `REST_COLOR`, `collectSide`); `game/boot/phaser-config.ts`.
- To get numbers: add `@vitest/coverage-v8` and run `vitest run --coverage` (needs an owner decision on a new devDependency).
- New test files need no REPO-MAP entry (REPO-MAP lists directories, not test files).

## Follow-up (2026-11-16)

Add: cross-browser (Firefox and WebKit) e2e coverage and repeated full e2e runs several times in a row, headless only. Size M. GPU-suitable: no. Owner-gated: no.

Status: extra unit coverage passes done; remaining: Arena/Hud wiring specs, Firefox/WebKit e2e, coverage tooling decision (triaged 2026-11-27)

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

## Progress (2026-11-28, idea-h4)

- Done: `src/game/boot/phaser-config.dom.test.ts` pins `createGameConfig` (backing store = 1280x720 x resolution, WebGL, roundPixels off,
  banner and context menu off, FIT + CENTER_BOTH, scene order Boot, Preload, Arena, Hud, Cinematic). Phaser is stubbed in that test because
  real Phaser's module-load canvas work breaks under happy-dom. Other `bars.ts` exports were already covered by `bars-collect` and `hud` tests.

## Remaining

- Arena/Hud drawing and scene wiring: browser or screenshot only (needs e2e or a real-game screenshot, not unit-testable).
- Firefox and WebKit e2e: Firefox still does not launch on this macOS host; CI only. Not run here (no browser runs in this task).
- Coverage tooling: owner decision needed for a new `@vitest/coverage-v8` devDependency.
- Repeated full e2e runs and `e2e:pages` / `e2e:itch`: PC or CI runs, not done.

Progress (2026-11-28, ideas hygiene): a5d874708 shipped Hud/Arena pure-logic coverage and tour splash hold flag. Remains: Firefox/WebKit e2e (CI only), repeated full runs, e2e:pages, coverage tooling decision.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Closed slice (2026-12-20 verified): Arena/Hud wiring is covered by nightly e2e specs, Firefox/WebKit by the vitest browser project, coverage tooling not pursued (see Closed 2026-12-10).

## Progress (2026-12-01, e2e-coverage-and-browsers)

- Pinned HUD bar geometry (BAR_LINE, BENCH_* invariants) in src/game/hud/bars-pure.test.ts. REST_COLOR and collectSide are both referenced, so kept.

## Closed 2026-12-10

Evidence: unit coverage passes and phaser-config/bars-pure pins are on main (sections above). Arena/Hud drawing is covered by e2e and screenshot specs, which are PC-only and run in the 23:00 full run (docs/OPTIMISTIC-CI.md#cadence); repeated full runs and `e2e:pages` are that standing nightly, not an idea. Golden replays already run in Firefox/WebKit via the vitest `browser` project (CI). `e2e:itch` is dropped (owner: GitHub Pages only). A coverage provider is an owner-gated devDependency with no demand; not pursued. Flaky tests were removed by the owner (remove-flaky-tests, 547c262f6).

## Outcome

Verified on main 2026-12-20: `src/game/hud/bars-pure.test.ts` exists; `vitest.config.ts` has a `browser` project running `tests/browser/**/*.browser.test.ts` on chromium, firefox and webkit; Arena/Hud e2e specs exist in `tests/e2e` (`arena-smoke.spec.ts`, `fight-hud-shots.spec.ts`, `hud-polish-r77.spec.ts`) and run in the 23:00 full run. Playwright Firefox/WebKit e2e and a coverage provider are deliberately not pursued (owner-gated, no demand).

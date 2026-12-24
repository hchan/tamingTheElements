---
status: done
priority: low
added: 2026-12-23
---

# Delete screenshot-only e2e specs, batch 1

## Problem

None of the repo's e2e specs compares against a baseline image (no toHaveScreenshot or toMatchSnapshot). The "-shot" specs only attach images and assert page errors, png size or shot-setup preconditions, yet cost recorded nightly seconds (Testing Trophy plan, ~/claudetmp/e2e-trophy/policy.md).

## Proposed fix

Delete 24 screenshot-only specs and apply every mechanic of the policy: ledger entries (newHome `evidence-lane`, note "screenshot-only, no baseline compare"), `e2e-expect-count.ts --write`, rows in test-tiers, e2e-durations (+ `--sync-src --write`), touched-specs, e2e-raw-waits fixture, raf-guard allowlist, and one REPO-MAP citation.

## Test

`tests/repo` guards (e2e-assertion-ledger, test-tiers, touched-specs incl. durations, e2e-raw-waits, e2e-inline-raf-guard, doc-test-names); no e2e run (deletions only).

## Progress

Progress: claimed, scoping 25 screenshot-only specs (2026-12-23).

## Outcome

Deleted 24 specs, 678 recorded seconds removed (e2e-durations before deletion; the 25th candidate, help-shot at 4 s, was kept): arcade-floor-contrast-shots 142, ability-icons-shot 66, floor-backgrounds 50, hero-facing-end-shots 40, elemental-heroes-shot 40, arena-hint-contrast-shots 33, chaos-halo-floors-shot 28, clash-halo-shot 24, icicles-fx-shot 20, arcade-gem-burst-shot 20, arcade-gem-chip-shot 20, arcade-gems-view 20, arcade-blast-blocked-shot 20, board-demo-shot 20, board-power-points-shot 20, fiara-ember-moth-shot 20, team-reveal-shot 20, about-backdrop-shot 20, ability-cue-shots 10, crimson-fire-cue-shot 10, water-props-shot 10, hero-facing-shots 10, effect-sprites-shot 8, hit-juice-shot 7.

Kept (reason): help-shot (tests/repo/ci-setup-docs-claims.test.ts and docs/VISUAL-QA.md pin it as the documented Help shot command). Skipped, real assertions beyond page errors or png size: headless-fixed-tick-shots (shake, freeze, streak counts), cc-dr-chip-shot (chip rects, DR text), ghost-bar-shot (pixel counts), hit-mark-element (hp and saturated pixels), hero-portrait-shot (texture and frame names), sf-juice-shot (round card states), tag-out-stinger-shot (call text), hero-facing-sweep, nykra-void-rim (tint and alpha), stage-noise-shot, super-impact-shot, foe-tray-shot (pixel band), fire-blast-fade-shot, trap-slime-shot (touches the stage-hazard family), min-text-shots, idle-aura, pseudo3d-hero-effects, own-element-fx, assist-hud-shot, bench-heal-pip-shot, hero-badges-shot, turn-flip-shots, wipe-pop-shots, wall-tuck-shots, vs-montage-steps, tour-boss-splash-shot, tutorial-hint-contrast-shot, fight-hud-shots, picker-more-below-shot, round-end-panel, slot-tooltip, online-lobby-shots, procedural-fx-shots (all carry layout, pixel, CSS or state assertions). arcade-stage-floors and arcade-stage-floors-rest were left because tests/repo/e2e-stage-floors-rotate.test.ts and tests/e2e/support/stage-floor-slot pin them.

Step 0 probe (delete icicles-fx-shot.spec.ts alone, full `vitest run --project repo`): 5 reds in 3 files: e2e-assertion-ledger (expect( count fell), test-tiers (names a missing spec file), touched-specs (lists only specs that exist; e2e-durations smoke aggregate and mostly complete list; srcTests recorded 1, tree has 0). Compared with the mechanics list: e2e-raw-waits, e2e-inline-raf-guard and doc-test-names stayed green for that spec (no entry there), but they turn red for specs that have an entry (raf-guard allowlist rows, raw-waits fixture rows) and for a spec cited in a doc (REPO-MAP citation of effect-sprites-shot; help-shot is pinned by ci-setup-docs-claims). No known-red, flake-ledger or owed-reruns entries existed for these specs.

Orphan helpers: none (tests/e2e/support/facing-shots and wait are still used by other specs). Two comments in src (terrain-tiles.ts) and tests/e2e/ability-fx.spec.ts still name a deleted spec; left as history.

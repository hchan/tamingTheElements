---
status: done
added: 2026-12-20
priority: high
class: process
---
# e2e-30min-t1-smoke-tag-1220

tools/ci/e2e-nightly-set.ts treated a spec as smoke when its source text contained `@smoke`, so comments such as "no @smoke" pulled P2 screenshot specs into the nightly important tier. Fix: `hasSmokeTag` strips `//` and block comments (string-aware) before matching. Smoke files go 27 -> 9 (the 9 files with a real tag).

Important tier: 92 -> 74 files. Dropped 18 files, 799 s of 3235 s (24.7 % of the recorded important total in tools/ci/e2e-durations.json; the planner's 39.5 % was of a 78-min run, not reproduced here):

ability-icons-shot 26, arcade-floor-contrast-shots 10, arena-hint-contrast-shots 20, assist-hud-shot 20, cc-dr-chip-shot 20, cutin 20, display-1440p 20, foe-tray-shot 9, headless-fixed-tick-shots 20, help-shot 2, hero-facing-sweep 72, loading-splash-shot 20, pseudo3d-hero-effects 80, roster24-pick 17, status-ring 217, trap-slime-shot 20, tutorial-hint-contrast-shot 20, victory-still 186 (seconds, all `.spec.ts`).

Test: tests/repo/e2e-nightly-set.test.ts "detects only real @smoke tags".

## Outcome

Merged on the e2e-30min-integ-1220 branch: smoke files 27 to 9 (tools/ci/e2e-nightly-set.ts `hasSmokeTag`).

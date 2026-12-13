---
status: done
added: 2026-12-13
priority: medium
---
# repo-tests-two-reds

Two red repo tests on main, fixed together.

- `no-dom-imports-in-tests`: `tests/repo/repo-map-art-wiring.test.ts` imports `src/game/fx/cutin-gate`; its chain (`@core/index`, views/pose-math, clamp01, pose-anim, tag-entry) is DOM-free (only a comment mentions Phaser), so the module is added to SAFE.
- `builder-result-missing-gate-log`: the `guard skipped: tools/ci/e2e-durations.json unreadable` line is intended (documented in `checkSrcTestsInBranch`; the fixture repo has no durations file). The case now expects exactly that line, not any stderr.

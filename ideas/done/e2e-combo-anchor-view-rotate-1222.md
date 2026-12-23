---
status: done
priority: high
added: 2026-12-22
---
# e2e: rotate the 1680x720 copies of combo-anchor tests 1 and 6

tests/e2e/combo-anchor.spec.ts takes about 396 s; tests 1 and 6 run at 1280x720 and 1680x720. Run the 1680x720 copies on a daily rotating
slot (as hero-portrait-shot.spec.ts); TTE_E2E_COMBO_FULL=1 or SHOT_DIR runs them every time. Titles unchanged (conditional skip), no assertion removed,
tools/ci/e2e-durations.json untouched.

## Outcome

Done in tests/e2e/combo-anchor.spec.ts: the 1680x720 copies of tests 1 and 6 run one per night (test 1 on even UTC days, test 6 on odd, SLOTS = 2;
TTE_E2E_COMBO_SLOT pins it), TTE_E2E_COMBO_FULL=1 or SHOT_DIR runs both. Titles unchanged (conditional test.skip), nothing removed, e2e-durations.json
untouched. Measured on the PC (short lane): file wall time about 396 s before, 4m00s (245 s job) after with 4 passed, 1 skipped. The router does not
forward TTE_E2E_COMBO_FULL to the PC (second run was identical, test 6 at 1680x720 still skipped), so the full copy there needs a pinned slot or a local SHOT_DIR run.

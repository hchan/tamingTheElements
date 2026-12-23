---
status: in-progress
priority: high
added: 2026-12-22
---
# e2e: rotate the 1680x720 copies of combo-anchor tests 1 and 6

tests/e2e/combo-anchor.spec.ts takes about 396 s; tests 1 and 6 run at 1280x720 and 1680x720. Run the 1680x720 copies on a daily rotating
slot (as hero-portrait-shot.spec.ts); TTE_E2E_COMBO_FULL=1 or SHOT_DIR runs them every time. Titles unchanged (conditional skip), no assertion removed,
tools/ci/e2e-durations.json untouched.

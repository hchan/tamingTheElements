---
status: done
priority: high
added: 2026-12-13
---

# Map the input area to the a11y-features and help-controls specs

The hotkey remap commit 7fcd01811 broke tests/e2e/a11y-features.spec.ts and tests/e2e/help-controls.spec.ts, but the input area in tools/ci/touched-specs.json did not list them, so merge-time selection skipped both. Both are now in the input area; tests/repo/touched-specs.test.ts pins the 7fcd01811 file list.

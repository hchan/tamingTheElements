---
status: done
added: 2026-12-13
priority: high
---

# a11y key rebinding e2e: Tag defaults are 9 and 0

The nightly e2e on 9c1acb0 failed tests/e2e/a11y-features.spec.ts:117: `#bind-slot3-0` showed 9, the spec expected 3. Commit 7fcd01811 remapped the
defaults (trap 3, weather 4, super 5, guard 6, dash 7, charge 8, Tag 9/0). The spec now expects 9 for Tag 1 (slot3) and 0 for Tag 2 (slot4) after
reset. Spec-only; long gate (a11y spec, no @smoke tag).

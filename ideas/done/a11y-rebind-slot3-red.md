---
status: done
added: 2026-12-13
priority: high
---

# a11y rebind slot3 nightly red (already fixed on main)

The nightly e2e on 9c1acb0 failed tests/e2e/a11y-features.spec.ts:117: `#bind-slot3-0` showed 9, the spec expected 3. Cause: the 2026-12-12 default
remap made Tag 1 default to 9 (src/game/platform/input/bindings.ts) and the spec still pinned 3. Main already carries the spec fix
(75d60a1a4, idea a11y-rebind-e2e-tag-default-9), so this WP only re-verified the spec on current main with repeated PC runs.

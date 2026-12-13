---
status: done
added: 2026-12-13
priority: high
---

# Nightly red: a11y key rebinding e2e (slot3 shows 9)

Nightly e2e at 9c1acb0 failed tests/e2e/a11y-features.spec.ts:117 (`#bind-slot3-0` showed 9, expected 3). Cause: the spec was stale, not the product.
Commit 7fcd01811 intentionally remapped defaults (Tag 1 = Digit9, Tag 2 = Digit0; src/game/platform/input/bindings.ts:39-40). The reset path is fine.
Main already carries the spec fix (75d60a1a4, ideas/done/a11y-rebind-e2e-tag-default-9.md), and the defaults are pinned by
src/game/input/arcade-bindings.test.ts and keyboard-agent.test.ts. No further change needed; this WP only re-verifies the spec on current main.

Verification 2026-12-13 (PC short lane): the pre-fix spec (75d60a1a4^) failed twice (expected "3", received "9"); the current spec passed twice on HEAD.

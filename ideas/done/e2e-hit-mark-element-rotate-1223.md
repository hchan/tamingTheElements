---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: chore
---

# e2e trim: rotate hit-mark-element full-motion cases per UTC day

Goal: tests/e2e/hit-mark-element.spec.ts took 135 s for 8 cases. Run one full-motion element per UTC day by default (all four covered every 4 days), all with TTE_E2E_HIT_MARK_FULL=1; the reduced-motion case runs every time. Builds on ideas/done/e2e-30min-trim-hit-mark-element-1221.md.

## Outcome

The full-motion loop now runs one element per UTC day (index = floor(now / 86400000) mod 4, picker in tests/e2e/support/hit-mark-pick.ts), so all four are covered every 4 days; the single reduced-motion case (fire) runs every time. Flag TTE_E2E_HIT_MARK_FULL=1 runs all four. E2E_FULL_FLAGS and tools/ci/nightly-e2e.ts are NOT edited: a lane that wants full coverage must set TTE_E2E_HIT_MARK_FULL=1 itself. Pinned by tests/repo/e2e-hit-mark-pick.test.ts (the spec-wiring case fails on main). Spec cases per run: 5 -> 2. Measured PC time is in the builder report.

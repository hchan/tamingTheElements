---
status: done
added: 2026-12-20
priority: high
class: process
---

# e2e trim: assertion safeguard

Parent: `e2e-trim-overkill-screenshot-specs-1220` (branch idea-e2e-trim-1220). Shrinking e2e must never silently lose coverage.

## Progress

- Built `tools/ci/e2e-expect-count.ts` (`--write`, rejects unknown flags), baseline `tests/e2e-expect-baseline.json` (generated from main at this commit), ledger `tests/e2e-removed-assertions.json` (empty), guard `tests/repo/e2e-assertion-ledger.test.ts`, rule paragraph in docs/TESTING.md.
- Slice 1 (idea-e2e-trim-1220) already lowered counts in roster24-shot, hit-mark-element and arcade-stage-floors, and slice 2 will lower more: when they merge, each needs a ledger entry (or a deliberate `--write`) in the same merge. Not listed here because their changes are not on this tree.

## Outcome

Guard merged 2026-12-21. Baseline re-written on current main as a deliberate --write (26 specs had lower counts from earlier trim slices merged since the baseline was cut; blessed as the new floor). Test: tests/repo/e2e-assertion-ledger.test.ts.

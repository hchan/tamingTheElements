---
status: done
added: 2026-12-01
---

# nightly-target skips a tiered submit when another tier tested the sha

Why: tools/ci/nightly-target.ts may skip a tiered submit because the sha was "already tested", even when the earlier run was a different tier. The skip must compare the tier too.

Files: tools/ci/nightly-target.ts and its test.

Acceptance: a test that an important-tier run on sha X does not block a rest-tier submit on X (fails without the change).

Size: S.

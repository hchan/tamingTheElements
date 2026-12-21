---
status: idea
added: 2026-12-21
priority: high
---

# Demote low-value important-tier e2e specs to P2 (nightly under 30 min)

Goal: cut the important set's summed test-seconds by at least 20 percent by moving specs whose nightly value is low (covered by unit/dom tests,
screenshot-only, or near-duplicates of another P1 spec) to P2 in `tools/ci/test-tiers.json`. Never demote specs cited in QA-REGRESSIONS,
PARITY or known-red, smoke, online/lobby/netcode, or specs a P0 rule names.

## Outcome

Open.

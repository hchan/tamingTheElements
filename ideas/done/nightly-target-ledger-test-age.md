---
status: done
added: 2026-12-01
---

# nightly-target-ledger test fixture age

The ledger test fixture used finishedAt 11 h before NOW, past the 6 h age-only limit added in 678c78354, so the target fell back to the tip.

Result: fixture now derives finishedAt from LAST_GREEN_MAX_AGE_MS (half the limit before NOW); no production change.

---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Design docs status drift, round 2

Checked Status lines and dark/not-built claims in archon-board, element-gems, signature-traps, stun-meter, dark-flags against source flags.
Stale: element-gems (said builders implement it; GEMS_ON is true). Fixed, pinned by tests/repo/design-docs-status-round2.test.ts.
Accurate: archon-board, signature-traps (six live flags), stun-meter (no sim meter exists), dark-flags (own ledger test). signature-traps pinned.

Closed 2026-12-19: shipped in 32007e083

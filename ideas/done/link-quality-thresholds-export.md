---
status: done
sim: no
size: XS
added: 2026-12-08
---

# Export link-quality thresholds

`src/game/net/link-quality.ts` hard-codes the grade thresholds. Export named constants (LINK_FAIR_RTT_MS, LINK_POOR_RTT_MS, LINK_FAIR_STALL_SHARE, LINK_POOR_STALL_SHARE, STALL_MIN_UPDATES) and build the test edges from them. Behaviour unchanged.

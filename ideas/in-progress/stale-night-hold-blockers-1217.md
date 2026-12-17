---
status: in-progress
added: 2026-12-17
priority: medium
---

# Stale night-hold blockers (1217)

The owner removed the NOT PUSHED sim hold on 2026-12-17 (29aef5aaf). mvc-assist-sim-chain, archon-luminance-sim-slot and hard-ai-spread still carried free-text `blocked-by` about it, which pool-check-deps treats as blocked forever (exit 20). Rewritten to `none` (S2/S4 and the earlier assist slices are in ideas/done; archon-luminance-tour-view is done).

- 2026-12-17: in progress.

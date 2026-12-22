---
title: Trim tests/e2e/keyboard.spec.ts runtime by 30% without dropping assertions
status: done
priority: low
added: 2026-12-21
---

Measured 2026-12-21 on the PC (job 20261221-154102-short-013c4f, sha 1be42b8): 16 passed in 20 s (job 24 s,
queue wait about 15 min). The nightly's 142 s figure is stale; each test takes 0.7-3.1 s. Under the 40 s bar,
so nothing worth trimming; no spec change made. Check the nightly's per-spec duration source instead.

## Outcome (2026-12-22)
Closed without a spec change: measured 16 passed in 20 s on the PC (job 20261221-154102-short-013c4f), under the 40 s bar, so there is nothing worth trimming. The 142 s nightly figure was stale duration data, not spec cost.

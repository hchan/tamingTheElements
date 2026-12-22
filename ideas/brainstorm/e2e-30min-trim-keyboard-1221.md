---
title: Trim tests/e2e/keyboard.spec.ts runtime by 30% without dropping assertions
status: idea
priority: low
added: 2026-12-21
---

Measured 2026-12-21 on the PC (job 20261221-154102-short-013c4f, sha 1be42b8): 16 passed in 20 s (job 24 s,
queue wait about 15 min). The nightly's 142 s figure is stale; each test takes 0.7-3.1 s. Under the 40 s bar,
so nothing worth trimming; no spec change made. Check the nightly's per-spec duration source instead.

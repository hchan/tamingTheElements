---
status: in-progress
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# e2e 30 min: deep trim of tests/e2e/online-result.spec.ts

Goal: 2.5 min solo or less (now about 4.75 min) without dropping assertions. Find where time goes, use fast-forward or manual-step hooks where assertions are about the result view, boot both peers in parallel, shorten matches.

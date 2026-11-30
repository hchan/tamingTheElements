---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool-check-claim-retry-on-pacing

`pool:check --claim` exits 19 (launch pacing) and builders then skip the claim (seen on 6 builders 2026-11-30). Add `--wait` (sleep until the printed retry time, cap 6 min) or a short queue so claims are recorded. Test: pure pacing verdict plus a fake clock.

Merged: 6bd6993f7 (Merge pool:check --claim --wait (pool-check-claim-retry-on-pacing))

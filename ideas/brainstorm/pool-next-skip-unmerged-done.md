---
status: idea
added: 2026-12-01
sim: no | size: small | blocked-by: none
---

# pool:check --next must apply the claim's done checks

`pool:check --next` lists candidates that the claim then rejects with exit 10 ("done on unmerged branch" or "ideas/done file exists").
Evidence: on 2026-12-01 four builder spawns were wasted this way.
Fix: run the same done checks in `--next` that the claim runs, and hide those candidates.
Note: if another builder already holds this item, record it here only and do not build it.

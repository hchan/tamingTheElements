---
status: done
added: 2026-11-29
---

# pool:check --next hides kinds a builder cannot take

sim: no | size: small | blocked-by: none

pool:check --next lists candidates with kind=relay, owner, art or none that no builder can take, so each tick re-reads them. Add --builder (or default) to hide those kinds and print only buildable candidates; keep a flag to show all. Test in tests/repo. Same file as pool-next-hide-files-already-on-main: serialise after it.

Shipped: commit 740480a3b on main.

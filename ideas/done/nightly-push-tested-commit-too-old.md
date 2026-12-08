---
status: done
added: 2026-11-29
---

# Nightly push never advances: tested commit is thousands of commits behind main

sim: no | size: small | blocked-by: none

Nightly push log 2026-11-29: green run at 396f450 (Nov 27), 2070 untested commits stayed local, nothing to push, and a stale 'origin/main is not an ancestor' line while origin/main is in fact an ancestor of main. Decide a rule (e.g. test the newest main that passes gate:commit, or push the green prefix) and fix the ancestor message. Needs a read of tools/ci nightly push code first; test with a temp repo.

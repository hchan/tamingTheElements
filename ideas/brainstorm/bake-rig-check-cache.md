---
status: idea
added: 2026-12-01
---

# Speed up the shipped-rig bake check (44-54 s)

Found by bake-rig-test-sleeps: tests/repo/bake-rig-core.test.ts "the shipped rigs are up to date" re-bakes every shipped rig in `runBake({check:true})`. There are no sleeps to cut. Options: skip a rig whose inputs hash matches bake.lock.json (the lock already stores input hashes) and compare outputs by hash, or profile renderSmooth/encodePng. Keep the check able to detect stale outputs. Saving about 40 s of wall time on the slowest repo test file.

---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# pool:check --next names the real claimant in "claimed by"

Problem: "claimed by" sometimes prints the idea's own slug instead of the builder holding the claim.
Change: resolve the claim record to the claimant builder id and print that.
Files: tools/ci/pool-check.ts (pool-next output), its test.

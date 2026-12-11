---
status: done
priority: low
added: 2026-12-08
---
# pool-check exit code collision

EXIT_CLAIM_LOCK_BUSY (20) collides with EXIT_BLOCKED_BY (20). Move lock-busy to 24 and test all pool-check exit codes are distinct.

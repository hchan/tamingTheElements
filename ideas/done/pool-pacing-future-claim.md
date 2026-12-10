---
status: done
priority: low
added: 2026-12-08
---
# Pool pacing: future-dated claims

A claim stamped in the future (clock skew, bad record) gives a negative age in pacingVerdict, blocking launches until the clock catches up. Ignore such claims.

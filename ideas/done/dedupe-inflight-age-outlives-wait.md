---
status: done
priority: low
added: 2026-12-09
---
# Pin in-flight max age above the dedupe wait

Test that INFLIGHT_POLL_MS < INFLIGHT_WAIT_MS < INFLIGHT_MAX_AGE_MS and that dedupeLoop gives up at the wait.

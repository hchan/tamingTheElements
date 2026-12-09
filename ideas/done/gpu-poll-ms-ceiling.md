---
status: done
priority: low
added: 2026-12-08
---

# gpu-poll-ms-ceiling

Goal: pollMsOf has a floor but no ceiling; TTE_JOBS_POLL_MS above the Node timer limit (2147483647) runs after 1 ms. Add POLL_MS_CEIL and fall back to the default above it.

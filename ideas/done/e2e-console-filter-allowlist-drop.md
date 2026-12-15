---
status: done
added: 2026-12-15
priority: medium
sim: no
---

# Empty the e2e console-filter allowlist and fail on stale entries

All 15 allowlisted specs now import parity/console-filter. Empty ALLOWLIST and assert that an allowlisted spec which already imports the filter is stale, so the ratchet cannot loosen again.

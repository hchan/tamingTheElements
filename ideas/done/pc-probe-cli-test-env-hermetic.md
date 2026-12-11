---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# pc:probe CLI tests: hermetic child env

The CLI tests build env from process.env; an operator TTE_PC_PROBE_TTL_SEC=0 or small TTE_PC_PROBE_DETAIL_MS breaks the cache test. Strip TTE_PC_PROBE_*, TTE_REMOTE*, TTE_SSH and pin the TTL.

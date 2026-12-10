---
status: done
priority: low
sim: no
size: S
added: 2026-12-08
---
# Pin docs/TESTING.md probe backoff to PROBE_BACKOFF_MS

tests/repo/pc-probe-doc.test.ts checks the "tries at 0, 3 and 8 s" and "45 s budget" wording against PROBE_BACKOFF_MS and PROBE_TOTAL_MS.

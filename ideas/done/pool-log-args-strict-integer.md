---
status: in-progress
priority: low
added: 2026-12-08
---

# pool-log-args strict integer

parseLogArgs in tools/ci/pool-check-next.ts accepts '' and ' ' (as 0) plus '0x10' and '1e2' for --files and --tool-calls. Require /^\d+$/ before Number.

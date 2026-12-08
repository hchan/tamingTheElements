---
status: done
added: 2026-12-01
source: scout-c4-detect
---

# disk-guard trend log write failure is silent

tools/ci/disk-guard.sh appends to the trend log with `2>/dev/null || true` (log_trend, the stalled-tier line, tier_done), so an unwritable trend log silently stops the disk trend history. On failure print one `disk-guard: trend log not written: <path>` line to stderr (once per run); exit code unchanged, nothing new deleted.

Test: tests/repo/disk-guard-log.test.ts, TREND_LOG in a read-only dir expects the stderr line; fails today.

Acceptance: a failed trend write is visible in the run output; exit code unchanged. sim: no, size: S.

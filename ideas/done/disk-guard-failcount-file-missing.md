---
status: done
added: 2026-12-13
priority: low
---

# disk-guard failure counter file missing noise

A clean `disk-guard.sh go` run printed "line 391: .../disk-guard.failcount.<pid>: No such file or directory" on stderr: the counter file was only created by the first failure, and the shell reports a failed `<` redirect before the `2>/dev/null` of `wc` applies. Fixed by creating the file at startup and reading it only when it exists; exit status semantics unchanged. Test: tests/repo/disk-guard-exit-status.test.ts (failure counter is quiet).

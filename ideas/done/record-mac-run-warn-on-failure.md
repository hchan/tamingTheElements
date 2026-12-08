---
status: done
added: 2026-12-01
sim: no
size: S
---

# recordMacRun warns on stderr when it cannot record a row

`recordMacRun` (tools/ci/pc-run-ledger.ts) swallowed every error, so a Mac gate or cpu-fallback row could vanish from the run ledger with no cause (it then reads as a missed gate slot). Keep returning null (advisory) but print `WARN pc-run-ledger: Mac run not recorded: <err>` to stderr. Test: tests/repo/pc-run-ledger.test.ts, non-git cwd.

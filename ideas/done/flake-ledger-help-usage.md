---
status: done
added: 2026-12-12
priority: low
---

# flake-ledger-help-usage

Verified by scout 9 (read, and run where side-effect free).

- **Files:** tools/ci/flake-ledger.ts, tests/repo/flake-ledger.test.ts
- **Goal:** main() throws new Error('usage: ...') (lines 67-68) when there is no `merge` command or no files, so `--help` and unknown commands print a Node stack and exit 1. Export main(argv): number and guard the entry with process.exit(main(process.argv.slice(2))). --help/-h prints usage on stdout and returns 0; bad usage or an unknown flag prints one usage line on stderr and returns 2, no stack, before the ledger is read or written (same shape as ideas-stale.ts).
- **Test:** new case in flake-ledger.test.ts: main(['--help']) returns 0 with usage on stdout; main([]) and main(['--bogus']) return 2 without throwing and LEDGER_PATH is never written.
- **Acceptance:** `pnpm flake:ledger --help` exits 0, `--x` exits 2, no stack; `merge <files>` unchanged; no src/core edits.

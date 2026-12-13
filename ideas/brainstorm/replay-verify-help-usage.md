---
status: idea
added: 2026-12-13
priority: medium
---

# replay-verify treats --help as a replay file

Running `tools/replay-verify.ts --help` prints `FAIL --help: ERROR ENOENT` and exits 1 (confirmed by running).

## Brief
- files: `tools/replay-verify.ts`, `tests/repo/replay-verify-main.test.ts`
- goal: in `main()`, `--help`/`-h` prints the usage line and exits 0 before reading any file; any other argument starting with `-` prints usage plus `unknown flag` and exits 2.
- test: `main(["--help"])` returns 0 with usage on stdout; `main(["--bogus"])` returns 2, nothing on stdout, no `FAIL` line. Both fail first.
- acceptance: neither call reads a file; real replay paths behave as before.
- sim: no. size: XS.

---
status: idea
added: 2026-12-12
priority: low
---

# guards-for-files-help-usage

Verified by scout 8 (read and run with no side effects).

- **Files:** tools/ci/guards-for-files.ts, new tests/repo/guards-for-files-cli.test.ts
- **Goal:** `--help` is passed to changedFiles() as the base ref: git 'invalid option' text, a stack, exit 1. `--help` prints `usage: guards-for-files.ts [base=main] [files...]` and exits 0; a first arg starting with `-` that is not --help prints a one-line message plus usage on stderr and exits 2.
- **Test:** spawn --help (status 0, stdout has usage:) and --bogus (status 2, stderr has --bogus, no 'invalid option', no stack).
- **Acceptance:** the new test fails before the change and passes after; the tool's existing tests stay green; no src/core edits.

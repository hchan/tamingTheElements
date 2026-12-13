---
status: idea
added: 2026-12-12
priority: low
---

# dropped-test-cases-help-usage

Verified by scout 8 (read and run with no side effects).

- **Files:** tools/ci/dropped-test-cases.ts, new tests/repo/dropped-test-cases-cli.test.ts
- **Goal:** argv[2] is the base ref, so `--help` becomes `git diff --help...HEAD`: git usage, an uncaught execFileSync stack, exit 1. `--help` prints `usage: dropped-test-cases.ts [base=main] [head=HEAD]` and exits 0; other args starting with `-` print a one-line message plus usage on stderr, exit 2; a git failure on a bad ref gives one line, exit 2, no stack.
- **Test:** spawn --help (status 0, stdout has usage:) and --bogus (status 2, stderr has --bogus, no 'at ' stack lines, no 'usage: git diff').
- **Acceptance:** the new test fails before the change and passes after; the tool's existing tests stay green; no src/core edits.

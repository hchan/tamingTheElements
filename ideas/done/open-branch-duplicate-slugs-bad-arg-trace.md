---
status: done
added: 2026-12-13
sim: no
size: S
priority: low
---

# open-branch-duplicate-slugs: bad args and git failure

The CLI ignored all args and printed a raw Node stack trace when git failed. Now an unknown argument prints a one-line usage and exits 2; a git failure prints one line and exits 3. `parseArgs` and `runCli` (injectable git runner) are exported; test in tests/repo/open-branch-duplicate-slugs-cli.test.ts.

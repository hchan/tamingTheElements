---
status: idea
added: 2026-12-12
priority: medium
---

# idea-relink-unknown-flag-no-write

Verified by scout 8 (read and run with no side effects).

- **Files:** tools/ci/idea-relink.ts, new tests/repo/idea-relink-cli.test.ts
- **Goal:** Only `--check` is read from argv; any other argument (`--help`, a typo like `--chek`) runs relinkIdeas(root, true), which rewrites markdown links and known-red.json, and exits 0. Allow only `--check`; `--help` prints `usage: idea-relink.ts [--check]` and exits 0 without writing; anything else prints a one-line message plus usage on stderr and exits 2 without writing.
- **Test:** temp git repo under .scratch/ (mkdtempSync, as idea-relink.test.ts does) with ideas/done/x.md and a markdown file linking ideas/brainstorm/x.md; run with --chek (status 2, stderr has it) and --help (status 0); the markdown is byte-for-byte unchanged both times.
- **Acceptance:** the new test fails before the change and passes after; the tool's existing tests stay green; no src/core edits.

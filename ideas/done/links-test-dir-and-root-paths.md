---
status: done
added: 2026-11-30
---

# links.test.ts: check directory paths and root files too

`tests/repo/links.test.ts` only checks backticked paths that end in a file extension. Extend it to also
check backticked directory paths (`tools/ci/`) and root files (`package.json`, `CLAUDE.md`) in README,
CONTRIBUTING, CLAUDE.md and docs/**/*.md, and fix stale ones (docs edits only). Keep a small, explained allowlist
for globs, placeholders and URLs.

## Progress

- DONE slice: tests/repo/links.test.ts checks backticked directories and root files; no stale paths found in docs. Allowlist: build output and retired locations (`war/`, `.oracle/`, `dist*/`, `out/`, `.scratch/`, `test-results/`, Linux-only visual baselines); bare names outside real top-level dirs are skipped.

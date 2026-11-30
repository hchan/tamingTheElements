---
status: done
added: 2026-11-30
---

# Test: backtick code paths in docs exist

Sibling of `tests/repo/docs-idea-paths.test.ts`. Every backtick `tools|tests|src|docs/...` file path in README.md, CLAUDE.md and docs/**/*.md must exist (globs, placeholders and fenced blocks skipped), so a deleted file that docs still cite fails. Stale cites found on first run are allowlisted with a reason.

---
status: done
priority: low
added: 2026-12-08
---

# Scout briefs: optional already-done-check line (slice)

`tools/ci/scout-brief-check.ts` now prints `WARN <slug>: no already-done-check: line ...` for a brief block without an `already-done-check: <result>` line (exit code unchanged, so existing fixtures still pass); `ALREADY_DONE_RE` lives in `tools/ci/scout-format.ts`. Tests: `tests/repo/scout-already-done-check.test.ts`. The coordinator-loop rule text (under `.claude/`) does not yet name the line; the parser's FIELD_KEYS stays equal to that text (pinned by scout-format-docs.test.ts).

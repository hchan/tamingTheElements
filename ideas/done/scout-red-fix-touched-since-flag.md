---
status: done
priority: low
added: 2026-12-10
---

# Scout check flags red-fix briefs without a touched-since line

`scout:check` (tools/ci/scout-brief-check.ts) prints `WARN <slug>: red-fix brief has no touched-since: line` for a brief whose slug matches `red-fix|fix-red` or that names a `tests/e2e/*.spec.ts` and lacks a `touched-since: <git log <last-green>..main -- <spec>>` line. Soft: exit code unchanged. Regexes in tools/ci/scout-format.ts; tests in tests/repo/scout-touched-since.test.ts. Left: naming the line in `.claude/rules/coordinator-loop.md` rule 8.3 (owner-edited file).

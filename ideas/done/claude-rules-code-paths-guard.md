---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# docs-code-paths: also scan .claude rules, skills and agents

tests/repo/docs-code-paths.test.ts checks backticked tools|tests|src|docs paths only in README.md, CLAUDE.md and docs/. Extend to .claude/rules/*.md, .claude/skills/**/SKILL.md and .claude/agents/*.md; fix stale paths.

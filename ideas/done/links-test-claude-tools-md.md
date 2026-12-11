---
status: done
priority: low
added: 2026-12-08
---

# links.test.ts: also scan .claude, tools, SECURITY, ideas/README and .github markdown

Widen the `files` list in `tests/repo/links.test.ts` to .claude/rules, skills, agents, tools/**/*.md, SECURITY.md,
ideas/README.md and .github/*.md; fix dead paths (tools/assets/victory-warp/README.md names a missing matte.py).

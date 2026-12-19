---
status: done
added: 2026-12-17
priority: low
Sim: no
---

# CLAUDE-SETUP doc claims

`tests/repo/claude-setup-doc-claims.test.ts` pins docs/CLAUDE-SETUP.md against `.claude/`: every `.claude/` path named exists, the agent and skill tables list exactly the agent files and skill folders, and the hook table equals the hooks wired in settings.json. No doc drift was found.

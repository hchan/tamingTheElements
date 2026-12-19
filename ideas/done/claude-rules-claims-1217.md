---
status: done
added: 2026-12-17
priority: low
---

# .claude/rules cite only existing scripts and paths

Every `pnpm <script>` and tools/, docs/, src/, .claude/ path quoted in `.claude/rules/*.md` must exist (gitignored opt-in files such as agent-pool.on are skipped). Pinned by `tests/repo/claude-rules-claims.test.ts`. Audit found no drift, so no rules file changed.

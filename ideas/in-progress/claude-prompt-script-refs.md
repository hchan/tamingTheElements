---
status: in-progress
added: 2026-12-02
---

# Check script and tool refs in .claude prompts

## Problem

Agents follow `pnpm <script>` and `tools/...` references in `.claude/skills/*/SKILL.md`, `.claude/agents/*.md` and `.claude/tick-prompt.md`. `tests/repo/docs-pnpm-scripts.test.ts` covers only README, CLAUDE.md, docs and `.claude/rules` (lines 19-23), so a renamed script silently breaks an agent's instructions.

## Proposed fix

Add `tests/repo/claude-prompt-script-refs.test.ts`: same `pnpm <name>` extraction and builtin/wildcard skips, over tracked files only (`git ls-files`), plus a check that cited `tools/...` paths exist. Failures print file:line and the ref. Fix any stale prompt text found.

## Test

The new test; proof that it bites: a copy of one SKILL.md with a renamed script run through the pure checker goes red.

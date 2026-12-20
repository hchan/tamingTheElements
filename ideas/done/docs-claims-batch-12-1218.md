---
status: done
added: 2026-12-18
priority: medium
---

# Docs claims batch 12: agents, design docs, tool READMEs, SECURITY

Pinned checkable claims in `.claude/agents/*.md`, `docs/design/*` (except archon-magic), tool READMEs, SECURITY.md and legacy ARCHIVE.md in `tests/repo/docs-claims-batch-12-1218.test.ts` (paths exist, pnpm scripts exist, constants match). Test-only; docs untouched.

Drift found and pinned at the real value (docs not edited):

- `docs/design/delayed-hyper.md` says `swap.ts, 243 lines`; the file is 245 lines.
- `docs/design/delayed-hyper.md` says the data file has cost 1/2/3 bars; `DELAYED_HYPER_COST` is now flat `SUPER_COST`.
- `.claude/agents/determinism-reviewer.md` does not cite `tests/lint/core-bans.test.ts`; only repo-score does.

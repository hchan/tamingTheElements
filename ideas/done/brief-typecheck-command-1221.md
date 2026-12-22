---
status: done
added: 2026-12-21
priority: low
class: process
---

# Coordinator briefs say `tsc --noEmit -p .`, which checks nothing

Coordinator briefs tell builders to run `tsc --noEmit -p .`. The root tsconfig has `files: []` plus project references, so that command checks nothing and misses errors such as TS5097 in tools/. The right command is `corepack pnpm typecheck` (`tsc -b`, what merge:queue runs).

`git grep -n "tsc --noEmit -p \."` finds no match in the repo on 2026-12-21: `.claude/agents/wp-implementer.md` already says to use `corepack pnpm typecheck`. The bad string therefore lives in the coordinator's brief text (a prompt or template outside the tree). Find that source and fix it; add a repo test only if the text is in a tracked file.

## Outcome (2026-12-21)

The string came from coordinator brief text, not a tracked file (`git grep` finds none). Coordinator briefs since 2026-12-21 13:00 name `corepack pnpm typecheck`; no repo change or test needed.

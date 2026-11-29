---
status: idea
added: 2026-11-29
sim: no
size: S
---

# wp-implementer runs base:check --fix at start

Worktrees start up to 100+ commits behind local main. The wp-implementer agent prompt already says to compare HEAD with main, but agents still skipped it. Make the first step of the agent definition (`.claude/agents`) run `corepack pnpm base:check --fix` and state both shas in the report; add a repo test that the agent file contains that command. Exit 9 means rebase by hand. Related: `mq-add-report-zero-ahead-loudly`.

---
status: idea
added: 2026-11-29
sim: no
size: small
---

# Nightly fix: say why "could not prepare the fix worktree"

The 2026-11-29 fix job for c4cabb0 ended `red-unfixed` with only `could not prepare the fix worktree`, so the night stayed NOT PUSHED and the cause (worktree add vs pnpm install vs timeout) is invisible.

Work: in `prep` (tools/ci/nightly-fix-loop.ts, line ~79) record which step failed (worktree add code, install code, timeout) plus the last 2 lines of its output in the blocker text; retry install once. Test in the nightly-fix-loop tests with a fake runner whose `worktree add` / install fails. Separate from nightly-fix-claude-failure-reason (claude exit) and nightly-red-self-heal.

Files: tools/ci/nightly-fix-loop.ts, its test.

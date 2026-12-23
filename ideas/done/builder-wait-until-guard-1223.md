---
status: done
added: 2026-12-23
priority: medium
class: process
---

# Builders cannot start wait-until helpers without a coordinator opt-in

Seen 2026-12-23: builder briefs say "Do NOT start wait-until helpers", but builders still start them (e2e-idle-aura-trim-1223 started two). Leftover helpers fire stray notifications into the coordinator session and keep running after the builder ends.

## Shape
- `tools/ci/wait-until.sh` refuses (non-zero, one-line reason) when run inside a `.claude/worktrees/agent-*` worktree unless `TTE_WAIT_UNTIL_OK=1` is set.
- The coordinator's own uses (main checkout, coordinator worktrees) are unaffected.
- Test: a repo test that runs the script with a fake agent-worktree cwd and expects the refusal, and with the env opt-in expects it to run (spawn with a timeout, no tmpdir).

## Acceptance
- The test fails without the change.
- `.claude/rules/wait-loops.md` names the opt-in in one line.

## Outcome
`tools/ci/wait-until.sh` exits 3 with one stderr line inside a `.claude/worktrees/agent-*` worktree (cwd or git toplevel) unless `TTE_WAIT_UNTIL_OK=1`. Test: tests/repo/wait-until.test.ts ("agent-worktree guard": refusal, opt-in, normal path); fails without the script change. `tools/ci/check-builder.ts` (runs from agent worktrees on purpose) sets the opt-in for its busy-retry pause. Rule line added to .claude/rules/wait-loops.md.

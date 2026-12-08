---
status: done
added: 2026-11-29
---

# Scouts run pool:check on each proposed slug

## Goal

Scouts and planners must run `pnpm pool:check <slug>` on every proposed brief slug and drop briefs that exit 10 (already done) before returning their list. Put the rule in the planner prompts so it is not left to the coordinator.

## Files

- `.claude/agents/small-planner.md` (and the scout prompt doc if one exists)
- `tests/repo/scout-pool-check-each-slug.test.ts` already exists: extend it to cover the prompt text.

## Acceptance

- The prompt states the rule and the exit-10 drop.
- A repo test pins the sentence in each prompt file it applies to.

Done: merged on main as 29c8018e7 Merge Merge scouts run pool:check per slug (scout-runs-pool-check).

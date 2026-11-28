#!/usr/bin/env bash
# SubagentStop hook: when an agent finishes, remind the coordinator to refill the agent pool from ideas/.
# Prints a short context line (plain stdout is added as context); never blocks.
# Planner/reviewer agents do not count toward the builder pool: stay silent for them (type from the hook JSON).
in=$(cat)
atype=""
if command -v jq >/dev/null 2>&1; then atype=$(printf '%s' "$in" | jq -r '.agent_type // empty' 2>/dev/null); fi
[ -n "$atype" ] || atype=$(printf '%s' "$in" | sed -n 's/.*"agent_type" *: *"\([^"]*\)".*/\1/p' | head -n 1)
case "$atype" in
  *-reviewer|*-planner|*-verifier|*-analyst|repo-score|Plan|Explore) exit 0 ;;
esac
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
n=$(ls ideas/brainstorm 2>/dev/null | grep -vc '^README' )
# launchable count (pool:check --ideas filters plan-only, blocked and sim-held ideas); raw file count if it fails
l=$(corepack pnpm -s pool:check --ideas 2>/dev/null | sed -n 's/^launchable ideas left: \([0-9]*\).*/\1/p' | head -n 1)
[ -n "$l" ] && n="$l"
echo "REFILL NOW, this same turn (owner, 2026-11-28): (1) run ListAgents and count only running BUILDERS (planners, reviewers and completed agents do not count); (2) if fewer than 10, launch narrow Sonnet builders immediately (about 12 files, 20-30 tool calls), from ideas/brainstorm (${n} launchable) or the ready queue, each with a STEP 0 already-done check; (3) do NOT wait for merges, gates or reports first: merging runs in a script file in the background and the shared-file rules only choose WHICH ideas can run together; (4) never state a running count that ListAgents did not show; (5) load is not a reason to hold back below 28 (PC-gate red rules in feedback-slow-pool-on-pc-reds still apply)."
exit 0

#!/bin/sh
# PreToolUse hook (Bash). Blocks inline wait loops that pgrep -f for merge:queue inside sh -c / nohup (they match themselves and deadlock).
# Wire it in .claude/settings.local.json: "command": "sh <repo>/tools/ci/guard-merge-wait.sh".
cmd=$(jq -r '.tool_input.command // ""')
case "$cmd" in
  *"sh -c"*pgrep*merge:queue*|*nohup*pgrep*merge:queue*)
    echo '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"pgrep -f merge:queue inside sh -c matches itself and deadlocks. Use sh tools/ci/wait-until.sh, or put the merges in a script file (.scratch/chainN.sh), one merge:queue per line, and run it with nohup sh <file>."}}';;
esac
exit 0

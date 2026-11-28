#!/usr/bin/env bash
# UserPromptSubmit hook (coordinator; opt-in like stop-agent-pool.sh): at the start of every turn, cron tick or owner, print
# push-alarm.mjs's NOT PUSHED line as context so a failed night is diagnosed in that tick. Silent when fine. Never blocks: always exit 0.
cat >/dev/null
[ "${TTE_AGENT_POOL:-}" = 1 ] || [ -f "${CLAUDE_PROJECT_DIR:-$PWD}/.claude/agent-pool.on" ] || exit 0
command -v node >/dev/null 2>&1 && node "$(dirname "$0")/push-alarm.mjs" </dev/null 2>/dev/null
exit 0

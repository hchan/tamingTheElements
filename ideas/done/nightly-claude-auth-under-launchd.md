---
status: done
added: 2026-11-28
---
# Nightly claude auth under launchd (done 2026-11-28)

Shipped: claudeEnv keeps CLAUDE_CODE_USE_* and fills missing ANTHROPIC_*/CLAUDE_CODE_USE_* keys from ~/.config/tte/claude-env (or $TTE_CLAUDE_ENV_FILE), and the fix loop runs a one-turn auth preflight before round 1 that stops with a clear blocker instead of burning rounds.

---
status: in-progress
priority: high
sim: no
size: S
added: 2026-12-08
---

# Nightly claude calls use the user's auth settings

Every nightly `claude` call passes `--restricted`, which ignores ~/.claude/settings.json, the file that gives the interactive session its Foundry auth (apiKeyHelper, env keys). launchd has only HOME and PATH, so the job fails with `CredentialUnavailableError`.

Fix: `userAuthSettings(home, read)` copies only apiKeyHelper, apiKeyHelperTTLMs and the env keys ANTHROPIC_*, CLAUDE_CODE_USE_*, AZURE_CONFIG_DIR into the `--settings` JSON of claudeArgs and the preflight args. No hooks, plugins or permissions. `--restricted` stays; the claude-env file stays as the fallback.

---
status: done
sim: no
size: S
added: 2026-12-08
---

# Nightly claude env: pass AZURE_CONFIG_DIR

The 02:00 and 05:00 nightly jobs failed their `claude-check` precheck for 6 nights (`azureADTokenProvider: ChainedTokenCredential authentication failed`), so origin/main stopped advancing.

Cause (measured 2026-12-08): the interactive session signs in to Foundry with the az login stored in `AZURE_CONFIG_DIR` (a separate directory, not `~/.azure`). The launchd-like env drops that variable and `readClaudeEnvFile` only accepted `ANTHROPIC_*` and `CLAUDE_CODE_USE_*`, so the nightly `claude` looked in `~/.azure` (no login there). Run under `env -i` with the same five provider keys: it failed without `AZURE_CONFIG_DIR` and printed `ok` with it.

Fix: `AZURE_CONFIG_DIR` (a directory path, not a secret) is now an allowed key from `~/.config/tte/claude-env`; the file gets one line. No other Azure key is read. Test in tests/repo/nightly-fix-claude-auth.test.ts.

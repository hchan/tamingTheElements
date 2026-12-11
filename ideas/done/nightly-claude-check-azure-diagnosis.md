---
status: done
priority: high
sim: no
size: S
added: 2026-12-08
---

# Nightly claude-check: show the real Azure credential error

The 02:00 claude-check failed with `azureADTokenProvider: ChainedTokenCredential authentication failed. CredentialUnavailableError: EnvironmentCredential is una...`; `preflightBlocker` cuts at 160 chars, hiding the clause that names the real cause.

Fix: for azureADTokenProvider errors keep the last credential-error clause (CredentialUnavailable / AuthenticationRequired), total cap about 300; the claude-check script appends the claude-env key NAMES that were loaded, whether AZURE_CONFIG_DIR is among them and whether that directory exists (boolean only, never a value or path). Tests with stubs only in tests/repo/nightly-fix-claude-auth.test.ts.

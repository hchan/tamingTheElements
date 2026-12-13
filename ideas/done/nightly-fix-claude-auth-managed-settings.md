---
added: 2026-12-13
status: done
priority: medium
size: S
---
# nightly-fix-claude-auth-managed-settings

The 12-13 nightly fix died on a managed-settings (forceLoginOrgUUID) login error; the blocker was a truncated dump. `preflightBlocker` (tools/ci/nightly-fix-logic-claude.ts) now recognises it and says: remove apiKeyHelper from the nightly claude settings. Test in tests/repo/nightly-claude-check.test.ts.

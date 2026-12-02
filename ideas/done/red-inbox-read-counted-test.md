---
status: done
added: 2026-12-02
---

# Test readInboxCounted and inboxPath

## Problem
`readInboxCounted` and `inboxPath` in tools/ci/red-inbox.ts have no direct test. If torn-row counting broke, a corrupt inbox would be silently read as healthy.

## Proposed fix
Add tests/repo/red-inbox-read-counted.test.ts using an inbox under the worktree `.scratch/` and the `TTE_RED_INBOX` override. No source change.

## Test
Valid rows returned; torn rows (bad JSON, keyless, null) counted not dropped; missing file gives `{rows: [], torn: 0}`; mixed rows; `inboxPath` honours the override. Mutation: stop counting torn rows and a case fails.

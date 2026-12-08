---
status: done
added: 2026-12-02
---

# Direct tests for appendE2eRed and inboxPath

## Problem

`appendE2eRed` and `inboxPath` in `tools/ci/e2e-red-inbox.ts` record every routed e2e red into the shared inbox. `tests/repo/e2e-red-inbox.test.ts` only reaches them through `writeE2eResult`; no test calls either directly, so the append-vs-overwrite contract, the missing-directory case and the "never silently dropped" warning have no focused guard. A silent detection path is itself red.

## Proposed fix

Add `tests/repo/e2e-red-inbox-append.test.ts` that calls both helpers with an explicit env (`TTE_E2E_RED_INBOX` and `PLAYWRIGHT_JSON_OUTPUT_FILE` pointing into a worktree `.scratch/` dir), never the shared git-common inbox.

## Test

- One red appends one parseable JSON line carrying `file:line` of the failing spec (the row stores no test title; the title lives in the report only).
- Two reds give two lines, the first intact (no overwrite).
- A missing directory is created; an unwritable path writes one `e2e-red-inbox: not written` line to stderr and does not throw.
- Exit 0 appends nothing; `inboxPath` honours the override and otherwise ends in `tte-gate/e2e-red-inbox.jsonl`.
- Mutation: swap `appendFileSync` for `writeFileSync`; the two-reds case must fail.

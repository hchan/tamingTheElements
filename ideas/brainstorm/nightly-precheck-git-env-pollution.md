---
status: idea
added: 2026-11-30
---

# Nightly precheck fails from git env pollution (GIT_DIR/GIT_WORK_TREE) and stale base

## Problem

- The nightly chain runs git commands from `tools/ci/nightly-push.ts`; when it is started from a hook or another git process, `GIT_DIR`, `GIT_WORK_TREE` or `GIT_INDEX_FILE` can be set and point those commands at a different checkout.
- The precheck then reads the wrong HEAD or index and reports a red that is not in main.
- A worktree that starts many commits behind local main (stale base) makes the same precheck judge old code.
- Current state to verify first: `GIT_REDIRECT_ENV` already exists in `nightly-push.ts` and `nightly-push-dry.ts` strips the same vars; find any other nightly entry (precheck, pc-snapshot, red-superseded) that still passes the raw env.

## Proposed fix

- Export one env scrubber (the `GIT_REDIRECT_ENV` filter) and use it for every `git` spawn in the nightly precheck and its helpers.
- Make the precheck compare `git rev-parse HEAD` with `main` and exit with a clear message when the base is stale, instead of judging.
- Keep the message to one line naming the redirecting variable so the log shows the cause.
- No change to what the precheck judges, only the environment it runs in.

## Test

- Set `GIT_DIR` to another repo in the spawn env and assert the precheck still reads the intended repo (fails without the scrubber).
- A stale-base fixture prints the stale-base line and exits non-zero.

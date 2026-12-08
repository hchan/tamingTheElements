---
status: done
added: 2026-12-01
---

# Fix the second cast in the DR chip e2e ("daze HALF then IMMUNE")

## Problem

On branch worktree-agent-a52190e114226e536 (merge of a232ed0d... plus 2 spec fixes), the spec
`tests/e2e/headless-fixed-tick-shots.spec.ts` "daze HALF then IMMUNE" reaches the IMMUNE check and sees `DAZE HALF`.
Likely cause: `cast()` returns as soon as the foe is `dazed`, and 62 steps after the first cast the first daze (about 50 ticks plus slack) may still read as `dazed`, so the second Tornado never landed. Ward window is 200 ticks, so the ward did not lapse.

## Proposed fix

Before the second `cast()`, step until `ccFx()` no longer reports the foe dazed (bounded loop), then cast, then wait for a new `ccStarted` instead of the `dazed` kind alone. Rerun via the e2e router.

## Test

The spec passes on the PC.

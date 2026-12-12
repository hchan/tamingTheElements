---
status: done
priority: medium
added: 2026-12-12
---

# pool:check --next: hide art-session and .claude-only ideas from builder candidates

sim: no | size: small | blocked-by: none

## Problem

`pool:check --next --all` listed `kind=art`, `kind=owner` and `kind=relay` ideas, and ideas whose files are only under `.claude/` (stop-hook ideas), as `candidate`. Coordinator builders cannot take any of them (art session, owner decision, backend session, `.claude/` is never edited by builders), so the coordinator filtered them by hand every tick.

## Proposed fix

New pure helpers in tools/ci/pool-check-next.ts: `isClaudeOnly(text)` (every path from the `files:` front matter or `Files:` line, else path tokens in the body, is under `.claude/`) and `notBuilderReason(kind, text)`. `partitionNext` takes a `claudeOnly` predicate, counts those ideas as hidden `claude-only`, and with `--all` shows them with `notBuilder`. `nextOutput` prints them after the real candidates as `not-builder <slug> (<reason>) ...` instead of `candidate`. The exit code and the parallel cap count only builder candidates, so a not-builder idea is never the default pick.

## Test

tests/repo/pool-next-not-builder.test.ts (art, `.claude`-only, mixed and normal fixtures). tests/repo/pool-next.test.ts hidden-record expectation gains `'claude-only': 0`.

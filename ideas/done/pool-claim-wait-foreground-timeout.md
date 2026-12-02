---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool-claim-wait-foreground-timeout

## Problem

`pool:check --claim` now waits up to 600 s, but foreground Bash tools time out at 120 s.

## Proposed fix

Docs and briefs say to run `pool:check --claim` in the background or through tools/ci/wait-until.sh.

## Test

A repo test greps the docs/brief template for the background or wait-until wording.

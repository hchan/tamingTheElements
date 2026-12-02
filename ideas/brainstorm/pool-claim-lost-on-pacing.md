---
status: idea
added: 2026-12-01
source: builder report c4
---

# Pool claim lost when pacing returns exit 19 with --no-wait

## Problem
Builders run `pool:check <slug> --claim --no-wait`; most get exit 19 (launch pacing), so the claim is never recorded and a second builder can take the same idea.

## Evidence
Seen 6 times in the night of 2026-12-01 builder reports.

## Proposed fix
On 19 with --no-wait, record a pending claim (promoted when pacing allows), or let the coordinator claim at launch time.

## Test
tests/repo: a --no-wait claim under pacing leaves a pending claim record that blocks a second claim of the same slug.

sim: no
size: S


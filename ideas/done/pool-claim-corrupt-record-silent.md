---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# pool:check: a corrupt claim record is silently free, a missing since gives NaN

## Problem

In tools/ci/pool-check.ts the claim reader (line ~85) does `if (now - c.since <= CLAIM_STALE_MS)`; a claim JSON without a numeric `since` makes the difference NaN, the comparison false, and the file is deleted as stale. An unparsable claim hits the bare catch and is ignored, so the shared-file or sim slot looks free while its holder still runs. The lockVerdict age text also prints NaN for such a record.

## Proposed fix

Validate each record (string key and slug, finite numeric since); treat an invalid or unparsable record as held with a stderr line naming the file instead of deleting or ignoring it, and let it expire by file mtime.

## Test

Tests in the pool-check tests: a claim file with no since and one with torn JSON both still block that key (or warn) and the file is not removed; a valid stale claim is still removed.

Closed 2026-12-09 (ideas-closeout-2026-12-09): done on main, evidence: commit 1a4e52f19 (stale-claim-corrupt-record): corruptClaim holds invalid records and warns, tests/repo/pool-check-stale-claim.test.ts.

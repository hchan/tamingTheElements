---
status: done
added: 2026-12-19
sim: no
size: S
priority: low
---

# Direct tests for ackNotice, findNotice and runBriefText

`ackNotice`, `findNotice` and `runBriefText` in `tools/ci/red-notices.ts` have no direct test. Add `tests/repo/red-notices-ack-brief.test.ts` (mkdtemp under `.scratch/`): ack one id, ack `all`, a miss, already acked (a miss must not rewrite the file); run brief text with and without a last-green sha.

## Files

- tests/repo/red-notices-ack-brief.test.ts

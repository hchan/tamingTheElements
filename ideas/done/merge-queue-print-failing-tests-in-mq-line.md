---
status: done
class: process
added: 2026-12-20
priority: medium
---

# merge:queue puts the failing tests/repo names in the mq: result line

Source: the coordinator, 2026-12-20 tick efficiency lines.

The `mq: <branch> rc=21` line gives no cause; finding it meant grepping the runner log (seen three times on 2026-12-20). Print `rc=21 <first 3 failing test names>` in the result line.

files: tools/ci/merge-queue.ts and the runner script. acceptance: a fixture revert prints the names.

## Outcome

repoRedSuffix (tools/ci/mq-repo-red-note.ts, already appended by the in-repo tools/ci/mq-runner.ts) now names the first 3 failing tests plus a count; tests/repo/mq-rc21-names-red.test.ts. The external ~/claudetmp/mq-runner.sh prints only `mq: b rc=N`; the owner should run tools/ci/mq-runner.sh instead.

---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: process
---

# mq-add refuses an unmapped new e2e spec (mq-add-orphan-spec-precheck-1223)

Measured 2026-12-23: e2e-boot-http2-1223 and e2e-boot-skip-unused-packs-1223 waited about 4 h in the merge queue, then were rolled back (rc=7) by `tests/repo/touched-specs.test.ts > has few orphans`: both added tests/e2e/boot-profile.spec.ts without mapping it in tools/ci/touched-specs.json.

## Files

tools/ci/mq-add-orphan-precheck-pure.ts, tools/ci/mq-add-orphan-precheck.ts, tools/ci/mq-add.sh, tools/ci/mq-rc.ts, tests/repo

## Plan

mq-add.sh runs a precheck that reuses `orphanSpecs` on the branch tree and on main; when the branch adds a spec that is an orphan there and the branch total exceeds `maxOrphans`, it exits 82 (MQ_ADD_ORPHAN_SPEC) naming the spec(s) and tools/ci/touched-specs.json. Orphans already on main never block.

## Outcome

mq-add.sh refuses (exit 82, MQ_ADD_ORPHAN_SPEC) a branch that adds an e2e spec no touched-specs.json rule reaches while the orphan total exceeds the limit; orphans already on main never block. Test: tests/repo/mq-add-orphan-precheck.test.ts (code: tools/ci/mq-add-orphan-precheck-pure.ts, tools/ci/mq-add-orphan-precheck.ts).

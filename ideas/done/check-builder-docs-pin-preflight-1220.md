---
status: done
added: 2026-12-20
priority: medium
sim: no
---
# check-builder docs-pin preflight

A src/ change (delayed-hyper super.ts) failed the PC gate:commit after 351 s on whole-tree doc pins that the local preflight never ran.

## Outcome

Done 2026-12-20. repoGuardTests (tools/ci/check-builder.ts) takes an injectable repo-test lister and adds every tests/repo/docs-claims-*.test.ts and *-doc.test.ts for src/ or tools/ changes, deduped. Test in tests/repo/check-builder.test.ts.

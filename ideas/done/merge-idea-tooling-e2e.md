---
status: done
added: 2026-11-27
---

# Merge: idea tooling and e2e branches

Finished, unmerged one-off branches (tools/, tests/e2e, ideas). All queued; no duplicates. tools/ci and tests touched, no shared files.

All: touches src/core, goldens or shared files: no.

- wt-idea-bakeoff (d4600a07, 66700bc9) bake-off table builder, moves idea to in-progress, repoints links. Next: merge via merge:queue.
- wt-idea-deploy (d090aa50) deploy:pages builds locally, e2e:pages smoke only (tools/ci/deploy-pages.ts, ci-tools test). Next: merge via merge:queue (risk: CI tooling, gate:fast).
- wt-idea-e2e2 (9a3dd04f) weather e2e screenshots only when SHOT_DIR set (two specs). Next: merge via merge:queue (e2e spec change; run touched specs via router).

Result (2026-11-28): merged wt-idea-bakeoff and wt-idea-e2e2 (its idea copy dropped, done/ copy kept); wt-idea-deploy skipped, main already has the equivalent (localBuildArgs).

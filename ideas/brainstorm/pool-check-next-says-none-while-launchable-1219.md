---
status: idea
added: 2026-12-19
sim: no
priority: high
---

# pool:check --next prints none while ideas are launchable

Observed 2026-12-19 19:40 MST: `pool:check --next` printed `none`, while `pool:check <slug> --sim no` returned code 0 (launchable) for at least mq-add-lints-branch-files, builder-brief-idea-move-in-same-commit, signature-slot3-lavax, archon-freeze-heal-remove and ice-blast-slow-permanent-when-slots-full. Those slugs were absent from the `--next` output entirely (neither launchable nor blocked).

Goal: `--next` lists every brainstorm idea as launchable or blocked with a reason.
Test: a fixture idea with no ready.md entry must appear in the `--next` output.
Note: do not fix inside an unrelated branch; tools/ci/pool-check.ts is held by other branches.

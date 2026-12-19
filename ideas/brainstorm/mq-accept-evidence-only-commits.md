---
status: idea
added: 2026-12-17
priority: medium
---
# merge-queue accepts evidence-only commits despite rc=19

Goal: when a branch only adds or edits files under ideas/in-progress or ideas/done (evidence or progress notes, no code), merge-queue skips the rc=19 "idea still in brainstorm" refusal. Why: the tour-e2e-flake evidence branch would be refused. Files: tools/ci/merge-queue*.ts (merge-queue.ts is 496 lines: put new logic in a new helper module), test in tests/repo. Non-sim.

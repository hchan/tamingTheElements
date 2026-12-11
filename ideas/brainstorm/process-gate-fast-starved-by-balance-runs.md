---
status: idea
added: 2026-12-11
priority: medium
sim: no
---

# Builders' gate:fast starves behind long balance runs in the cpu-slot queue

Measured 2026-12-11: four builders' `gate:fast` runs (05:00 hook, 23:00 installer, docs, push-slot) sat in the cpu-slot queue for 15 minutes or more with empty output, because the 3 slots were held by the 64-seed balance runs (60-80 min each). Builders then reported "gate not run" and the coordinator merged on the merge flow's typecheck-only check.

Proposal (S): give `gate:fast` a reserved slot (or let it preempt the queue) so a short gate is never queued behind a 60-80 min run; or cap long balance runs at 2 of the 3 slots. Test: with 3 long jobs holding slots, a gate:fast job still starts within a bounded wait.

Files likely: tools/ci/cpu-slot.ts and its test. Not sim.

---
status: idea
added: 2026-12-20
size: S
priority: low
sim: no
class: process
---

# Spec comments may name tests/repo paths

touched-specs.test.ts fails when an e2e spec merely mentions tests/repo in a comment (hit on stage-hazards-rest.spec.ts 2026-12-20). Make the noE2e check ignore comments. Test: a spec fixture with such a comment passes.

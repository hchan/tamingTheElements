---
status: done
added: 2026-12-20
size: S
priority: low
sim: no
class: process
---

# Spec comments may name tests/repo paths

touched-specs.test.ts fails when an e2e spec merely mentions tests/repo in a comment (hit on stage-hazards-rest.spec.ts 2026-12-20). Make the noE2e check ignore comments. Test: a spec fixture with such a comment passes.

## Outcome

The "noE2e directories are not used by any e2e spec" check in tests/repo/touched-specs.test.ts now goes through `mentionsDir` (tools/ci/touched-specs-match.ts), which strips `//` and block comments first. Test: tests/repo/touched-specs.test.ts ("mentionsDir ignores comments and still flags real uses"), failing before the fix, passing after.

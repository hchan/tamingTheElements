---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---

# Cut the per-call rAF cost of the arcade-tag e2e helper

Owner goal: full e2e at most 30 min. `tag()` in tests/e2e/support/arcade-tag.ts waits two animation frames (about 0.5-1 s under SwiftShader) before every read. It is the main remaining cost of arcade-tag.spec.ts and arcade-tag-rest.spec.ts. Only the helper changes; the specs are owned by queued branches.

## Outcome

(filled in on completion)

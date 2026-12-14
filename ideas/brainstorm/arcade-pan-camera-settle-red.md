---
status: idea
added: 2026-12-13
priority: medium
---

# arcade-pan.spec.ts:59 red: "camera settles on the framing target"

On the PC short lane (job raw-20261214-052501-short-c5718c, branch e2e-network-changed-reds) arcade-pan.spec.ts:59 failed on both attempts and :159 was flaky, both with `camera settles on the framing target` (expected true, received false). The branch only changes console-error collection, so this is not from it; not yet rerun on main.

goal: rerun arcade-pan.spec.ts:59 on main through the PC router to see if it is pre-existing, then fix or record it in known-red.
files: tests/e2e/arcade-pan.spec.ts
test: the spec itself
acceptance: arcade-pan.spec.ts passes on main via the PC router, or the red is recorded
sim: no

---
status: in-progress
added: 2026-12-23
priority: high
size: S
sim: no
class: bug
---

# arcade-tag-rest.spec.ts:15 flake: #arcadeResults not visible

Nightly full run at 52f2ba7 (2026-12-23, passed): `arcade-tag-rest.spec.ts:15` failed on the first attempt with
`expect(locator('#arcadeResults')).toBeVisible()`, locator not found within 10000 ms; the retry passed.
Base: the queued trim branch worktree-agent-afa50760cf81ea2d5 (shared page, blind reads).

## Plan
Repeat 8x with retries 0 before any change, find which round end the 3v3 test steps past blind, fix in the spec
(no timeout raise, no waitForTimeout).

---
status: idea
added: 2026-11-29
size: S
sim: no
---
# gate-steps-runner-test

Unit test runStep and runStepAsync in the gate steps runner with an injected run argv (no pnpm): exit code and output tail.

Files: tests/repo/gate-steps.test.ts

Acceptance: green; a wrong exit code mapping fails it.

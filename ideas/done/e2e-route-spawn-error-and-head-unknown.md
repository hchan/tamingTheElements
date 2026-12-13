---
status: done
added: 2026-12-13
priority: medium
---

# e2e router: swallowed spawn error and unknown HEAD passing as proof

Two bugs in the e2e router.

1. `runLocal` dropped the child's `error` event (e.g. ENOENT): exit 1 with no message. It now writes the redacted message to stderr before resolving 1.
2. `headWarn` returned undefined when `git rev-parse HEAD` failed, so a green run with a known tested sha passed unflagged. It now warns when HEAD is unknown and the tested sha is known; `warnHead` then marks the run bad and the green exit becomes 99.

Test: tests/repo/e2e-route-spawn-error-and-head-unknown.test.ts.

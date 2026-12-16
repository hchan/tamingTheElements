---
status: idea
priority: medium
added: 2026-12-16
sim: no
size: S
---

# pc-gate-exit-125-classify

Goal: the vitest teardown-hang watchdog (pc-gate-vitest-teardown-hang-watchdog) kills a hung gate stage with exit 125, but tools/ci/e2e-result.ts and tools/ci/exit-result.ts do not know 125, so it reads as an ordinary failing exit. Classify 125 as its own verdict ("vitest teardown hang", not a test failure and not infra-lost) and show that reason in pc:gate status.

Files: tools/ci/exit-result.ts, tools/ci/e2e-result.ts, tests/repo/exit-result tests (existing or new)

Test: failing-first unit test: exit 125 maps to the teardown-hang verdict; 124 and other codes unchanged.

Acceptance: pc:gate status prints the reason for a 125 job; gate:fast green.

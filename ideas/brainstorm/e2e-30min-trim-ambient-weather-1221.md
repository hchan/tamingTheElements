---
status: idea
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/ambient-weather.spec.ts wall time

Goal: the full e2e run must finish in 30 minutes or less. tests/e2e/ambient-weather.spec.ts took 149 s in the last recorded run (tools/ci/e2e-durations.json, stale). Cut its wall time by at least 40 percent without losing coverage of any product behaviour that has no unit test: merge cases that boot the same stage, sample fewer stages, use fewer frames where a check is static, and move pure-logic asserts to existing unit tests.

---
status: done
added: 2026-12-20
priority: high
class: process
---

# e2e-30min t7d: arcade-local, arcade-tag, arcade-weather failed in the 4-worker important run

Tonight's 4-worker PC run (sha 33f3d4b, load1 about 32) timed out tests/e2e/arcade-local.spec.ts:211 (smallest-1280x720 and full-1280x720, inside `page.screenshot`), tests/e2e/arcade-tag.spec.ts:240 and tests/e2e/arcade-weather.spec.ts:68 at the 60 s budget; each passed on retry (36-47 s).

## Outcome

Load flakes, not product or test-logic bugs: no assertion failed, and a 1-worker PC run of all three specs passes (21 passed; arcade-local 211 16 s, arcade-tag 240 34 s, arcade-weather 68 30 s). No recent src/ui change touches them. Only arcade-tag:240 was a real cost problem (two full arena boots in one test); it is now split into two single-boot tests in tests/e2e/arcade-tag.spec.ts. arcade-local and arcade-weather are single-boot and left as is; a 4-worker rerun on a loaded PC is the check.

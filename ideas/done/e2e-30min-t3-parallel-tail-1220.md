---
status: done
added: 2026-12-20
priority: high
---

# Split the longest important-tier e2e files so 4 workers finish together (e2e-30min-t3-parallel-tail-1220)

With 4 PC workers the wall time is bounded by the longest single spec file. Split the three longest important-tier files
(outside online-result*, ability-fx, stage-hazards*) into halves of about equal duration; same tier, same titles, no test removed.

- tests/e2e/sprite-sheets.spec.ts (122 s)
- tests/e2e/arcade-stage-floors.spec.ts (96 s)
- tests/e2e/arcade-tag.spec.ts (78 s)

## Outcome

Split into six files, titles unchanged, all P1 (tools/ci/test-tiers.json). PC run on c7ab81c: 14 passed. Per-file seconds (sum of test times, one worker) after the split: arcade-tag 68.4, arcade-tag-rest 63.6, arcade-stage-floors 25.2, arcade-stage-floors-rest 22.0, sprite-sheets 15.3, sprite-sheets-fixture 23.5. Before (e2e-durations.json): arcade-tag 78, arcade-stage-floors 96, sprite-sheets 122. Shared setup is in tests/e2e/support/{arcade-tag,arcade-stage-floors,sprite-sheets}.ts; the raw-waits expect floors were lowered for assertions that moved into those helpers (tests/repo/fixtures/e2e-raw-waits.json).

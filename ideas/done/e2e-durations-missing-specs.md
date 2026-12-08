---
status: done
size: S
added: 2026-11-30
---
# gate:commit red: e2e-durations.json lists too few specs (12 missing > 10)

`tests/repo/touched-specs.test.ts` "e2e-durations.json has a positive smoke aggregate and a mostly complete spec list" fails: 12 specs missing, limit 10. Regenerate tools/ci/e2e-durations.json via tools/ci/e2e-durations.ts from the newest PC results, or add measured entries; never raise the limit. Files: tools/ci/e2e-durations.json. No src/core. No laptop gates. Source: touched-specs builder report 2026-11-30.

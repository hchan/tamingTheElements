---
status: done
added: 2026-12-22
priority: high
class: bug
sim: no
---

# Full e2e on an older green commit fails in 9 s: ordered config missing

The router (current main) always ran the full lane with `--config playwright.ordered.config.ts`. A full run on a green commit that predates that file (job raw-20261222-120930-full-f6ef67 on fed2406, submitted with `nightly:submit --allow-stale` for the push deadline) failed at once with "playwright.ordered.config.ts does not exist", so no e2e evidence could be produced for an older pushable sha.

## Outcome

Done 2026-12-22: `snapshotHasFile` in tools/ci/e2e-route-remote.ts checks the snapshot commit; `buildSpec` takes `orderedAvailable` and falls back to the default config when the tested commit lacks the ordered config. Test: tests/repo/e2e-order.test.ts (both new cases fail on the old main).

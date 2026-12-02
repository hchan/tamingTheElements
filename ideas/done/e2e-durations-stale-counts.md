# e2e-durations.json test counts go stale when a spec is trimmed
status: done
added: 2026-12-01
sim: no
size: S

A builder trimmed first-run-hint.spec.ts and help-controls.spec.ts but tools/ci/e2e-durations.json still lists 6 and 6 tests; the table skews e2e tier planning. Playwright's recorded `tests` (expanded loops, projects) cannot be compared to a source regex, so each entry gets a `srcTests` field (static `test(` count when recorded). A repo test fails when a spec's current count differs from `srcTests`, naming the spec and both counts. Refresh: `corepack pnpm e2e:durations -- --sync-src --write` (and any `--from` record stamps it too).

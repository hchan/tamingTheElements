---
status: done
added: 2026-11-30
---

# Close known-red entries after a green nightly or passing rerun

Goal: nothing closed `tools/ci/known-red.json` entries after a green nightly or PC rerun; all 8 open entries passed their 2026-11-30 PC rerun and waited on a human.

Files: `tools/ci/known-red.ts` (pure `closeKnownRed`, `applyClose`, `greenRunsFromHistory`, CLI `known-red.ts close [--rerun <spec> <sha> <iso>]`), `tools/ci/nightly-e2e.ts` (collect calls `applyClose` only when the status is `pass`; red is unchanged), `tests/repo/known-red.test.ts`.

Rule: an open entry closes (`status: fixed`, `closedBy`, `closedAt`) when a full green run or a recorded passing rerun of its spec is newer than the entry's red: `redSha` ancestry when recorded, else the pass day is after `redAt`/`firstSeen`.

Test: pure close cases, history parse, file rewrite. Acceptance: `gate:commit` green.

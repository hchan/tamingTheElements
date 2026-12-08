---
status: done
added: 2026-11-29
---

# Known-red entries for the 2026-11-28 nightly reds (verify and close)

Goal: the nightly of 2026-11-28 listed "Do next" known-red.json lines for responsive.spec.ts "menu, help, garrison and battle fit the viewport", roster24-shot.spec.ts "ouroth wyrm-coil: cast shots, no page errors" and tour-tile-name-size.spec.ts "tour tile names are 16 px and not clipped at 1280x720". `tools/ci/known-red.json` already holds all three (firstSeen 2026-11-28, status open, recorded by known-red-record-2026-11-29), so this brief is a verify step: confirm each entry's `idea` link resolves and its `titleIncludes` matches the nightly title exactly, and add any still missing, with a stated reason in the commit. Also record the c4cabb0 night's `weather-d5-help.spec.ts` "Help lists the Sky lesson without banned words" only if a PC repeat run shows it flaky.
Files: tools/ci/known-red.json (shared; one builder only).
Tests: tests/repo/known-red-ideas-exist.test.ts and the known-red repo test; `pnpm nightly:status` shows the three as `known-red`, not `NEW`.
Acceptance: next nightly status lists 0 of these as unrecorded. Sim: no.

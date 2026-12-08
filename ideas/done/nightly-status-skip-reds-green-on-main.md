---
status: done
added: 2026-11-29
---

# Nightly status: mark reds whose spec already passes on current main

sim: no | size: S

The 2026-11-29 nightly listed `weather-d5-help.spec.ts` as an unrecorded red, but `ceed448d5` had fixed it hours later; a builder was spent to prove it was green. `nightly:status` should note, per unrecorded red, whether a fix commit touching that spec exists after the nightly sha (`git log <sha>..main -- <spec>`), so stale reds are not briefed.

Files: tools/ci/nightly-status.ts (or its formatter), tests/repo for it
Acceptance: a red with a later commit on its spec prints "touched since: <sha>".

Progress 2026-11-29: done. `makeTouchedSince` (tools/ci/nightly-status.ts) wraps an injected git runner; `describeStatus` and `morningReport` take an optional lookup and `nightly:status` wires it. Test: tests/repo/nightly-status.test.ts.

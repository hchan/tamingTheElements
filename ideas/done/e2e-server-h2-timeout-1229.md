---
status: done
added: 2026-12-29
priority: high
class: bug
size: small
sim: no
---
# e2e-server H2 hit its 60 s limit in the 08:00 push gate: find which wait it was

## Goal

Follow-up to `ideas/done/e2e-server-port-move-test-1229.md`, which did not establish the cause. The push job's gate:commit on the Mac
refused to push 0abc401 because H2 in `tests/repo/e2e-server.test.ts` ran 60450 ms. It passed on the PC and in reruns.
Read the evidence again, give every wait on H2's path a limit, and either reproduce the failure or make the next one explain itself.

## Files

- `tests/repo/e2e-server.test.ts`
- `tools/ci/e2e-server.ts`, `tools/ci/e2e-hold-front.ts`
- `tests/repo/fixtures/fake-vite.cjs`

## Outcome

**Cause not established. Nothing here is claimed as a fix of the 08:00 failure.**

Evidence: `.git/tte-gate/nightly-push-status.json` (0abc401, `"pushed": false`, `gate:commit failed on the tested commit`) and
`nightly-push-gate.log` (`H2: ... 60450ms`, no failure text and no supervisor log).

Forced cases with the fake vite: only an `lsof` that ignores SIGTERM made the 0abc401 server miss 60 s on H2's path. Real `lsof` is
not shown to do that, and the current server already moves the port before it asks `lsof`. A very slow first preview (answered in
4.1 s) and a listener that accepts and never answers on the internal port (0.9 s) did not reproduce it.

Changed: git, `lsof`/`ps`, the build, port picking, the front's listen and a stalled upstream connect now have a limit and name
themselves in the log. A timed-out wait in the test reports the step, the times, the longest gap between polls, the last port probe,
the child's last output and its processes. Guards: `tests/repo/e2e-server.test.ts` (git, `lsof`, build, `withLimit`, report) and
`tests/repo/e2e-hold-front.test.ts` (stalled connect). The git, `lsof`, build and connect cases fail against the previous server.

If it happens again, read the report first: a long gap between polls means the test process was starved; no child output means the
supervisor never got that far; otherwise its log names the step.


---
status: done
priority: low
added: 2026-12-08
---
# Rerun online-result.spec.ts with --repeat-each 2 at normal PC load

Closes [waitup-online-repeat-each-run](waitup-online-repeat-each-run.md).

## Result (2026-12-10, measurement)

- `pnpm pc:probe` before: PC up, load 1.2, RAM 23.8 GB free, lanes idle.
- `pnpm e2e -- tests/e2e/online-result.spec.ts --repeat-each 2` via the router, offline/mocked, exit 0:
  17 passed, 0 failed, 1 flaky (passed on retry), 17m00s. Health during the run: load1 avg 10.9, max 12.49.
- e2e ran on: PC (queue job raw-20261210-123819-short-b0681a, short lane, sha b04db64 = snapshot of HEAD d8e93aa) -> exit 0.
- The :175 and :273 "#quickMenu hidden after 30 s" reds from the 2026-11-30 load-60 run did not recur at normal load.
- One flake remains: "a tab hidden for a few seconds mid-match still ends agreed" (spec line 243): `runTicks(a, 75)` got
  stuck at tick 300 (expected >= 307) on repeat1, passed on retry. Same symptom as the 2026-11-30 :251 red. Likely cause
  (unverified): lockstep stalls at an absolute tick (about 300) once b is hidden, so the +75 target is unreachable when the
  start tick after `runTicks(a, 50)` is above about 225. Not fixed here: no clear small fix without measuring the stall tick;
  stress with `pnpm e2e:flake --repeat 20 --grep 'a tab hidden for a few seconds mid-match' tests/e2e/online-result.spec.ts`.

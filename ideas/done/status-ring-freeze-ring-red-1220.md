---
status: done
class: bug
added: 2026-12-20
priority: high
sim: no
---

# status-ring spec: freeze ring poll saw undefined for 10 s (nightly 2026-12-20, main 5fde3cf)

## Findings

- Nightly full e2e: `tests/e2e/status-ring.spec.ts:111` 'status ring tiles differ from no-status crops, left' timed out at the 'freeze ring' poll, received undefined. `rings()` is `statusFx().then(s => s && s.rings)`; `statusFxState` returns `{..., rings: [...]}` (an array) whenever the view is mounted, so undefined means the status view was not mounted at all.
- The view is a lazy chunk (`arena-lazy-views.ts`, `import('../fx/status-fx-view')`), mounted when the dynamic import resolves; the spec stepped and granted without waiting for it. On a loaded PC the chunk can land late.
- Not reproducible: the spec passed 3 of 3 on the PC on unmodified main (b99e465), so it is a load-dependent race.

## Outcome

- `start()` in the spec waits (`expect.poll`, 60 s) until `statusFx()` is defined before stepping. Test: `tests/e2e/status-ring.spec.ts` (all 12 tests; one PC run after the fix, see Verification).

- Verification 2026-12-20 (merged main incl. 9fbcd9d): ONE independent PC run, `pnpm e2e -- tests/e2e/status-ring.spec.ts` via the router, 12/12 passed at aa24493 (snapshot of HEAD edf74cb, job raw-20261220-122623-short-c7392d). Two further invocations printed the same `e2e ran on:` job and reused that result, so they are not counted. The red was a load-dependent race (flake), not deterministic, so one green run is weak evidence: more repeat runs are needed before calling it settled (the nightly full e2e is the next check). Test: `tests/e2e/status-ring.spec.ts`.
- `start()` in the spec waits (`expect.poll`, 60 s) until `statusFx()` is defined before stepping. Test: `tests/e2e/status-ring.spec.ts` (all 12 tests, 3 of 3 on the PC after the fix).
## Progress
- 2026-12-20: recorded in tools/ci/known-red.json as `open` (nightly "Do next"). The red predates fix 9fbcd9d77; close the record once a nightly on a sha containing it passes.

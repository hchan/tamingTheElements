---
status: in-progress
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

- `start()` in the spec waits (`expect.poll`, 60 s) until `statusFx()` is defined before stepping. Test: `tests/e2e/status-ring.spec.ts` (all 12 tests, 3 of 3 on the PC after the fix).

## Progress

- 2026-12-20: recorded in tools/ci/known-red.json as `open` (nightly "Do next"). The red predates fix 9fbcd9d77; close the record once a nightly on a sha containing it passes.

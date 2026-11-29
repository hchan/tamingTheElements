---
status: done
added: 2026-11-28
---

# hero-unselect 1280x720 picker clip red: not reproduced on main

The nightly e2e red "World Tour picker 1280x720: tile names are not clipped and the rows sit inside the stack" (tests/e2e/hero-unselect.spec.ts) did not reproduce on main 5a60d3158.

`corepack pnpm e2e -- tests/e2e/hero-unselect.spec.ts`: 4 passed, 0 failed (both the 1920x1080 and 1280x720 clip tests green, 1.3 s for 1280).
`e2e ran on: PC (job 20261129-064720-short-921464, short lane) -> exit 0`

Treated as already fixed by an earlier merge or flaky (one run only; no src change made). If it reds again, capture the failing `tourPick` screenshot (`tour-1280.png`) and the clipped tile names from the first assertion.

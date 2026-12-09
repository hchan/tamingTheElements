---
status: done
priority: low
added: 2026-12-08
---

# fun-report strict integer flags

`tools/sim/fun-report.ts` read `--seeds`, `--seed` and `--level` with bare `Number()`: `--seeds abc` gave NaN, played zero matches, exited 0 and
overwrote `out/fun-report.json`. Validate with `parseIntFlag` (seeds >= 1, seed >= 0, level >= 1) before any match runs; exit 2 naming the flag.
Test: `tests/repo/fun-report-args.test.ts`.

---
status: done
added: 2026-12-01
---

# hero-floor-contrast --min abc flags nothing

## Problem

`const MIN = Number(values.min)` in tools/assets/hero-floor-contrast.ts: `--min abc` gives NaN so no pair is ever flagged (silent pass); `--min ""` gives 0.

## Proposed fix

`parseMin` in tools/assets/hero-floor-args.ts: plain decimal >= 0 only (rejects '', hex, exponent, Infinity, sign); default 1.5 when the flag is absent; else a usage error.

## Test

tests/repo/hero-floor-min.test.ts (fails with a plain `Number()` stub).

Done: 2026-12-01, parseMin in tools/assets/hero-floor-args.ts wired into hero-floor-contrast.ts.

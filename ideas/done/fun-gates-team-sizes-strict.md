---
status: done
added: 2026-12-01
---

# fun-gates --team-sizes strict parse

## Problem

`parseTeamSizes` used `Number(x)`, so `0x2`, `1e0` and ` 2` were accepted as team sizes.

## Proposed fix

Require each comma-separated entry to match `/^[123]$/`; the error names `--team-sizes` (CLI exit 2 via `main`).

## Test

`tests/repo/fun-gates.test.ts`: rejects '0x2', '1e0', '', ' 2', '2 ', '1,,2', '1,0x2'; accepts '2' and '1,3'.

Done: strict parse landed (fun-gates-team-sizes-strict).

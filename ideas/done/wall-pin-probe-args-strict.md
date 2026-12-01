---
status: done
added: 2026-12-01
---

# wall-pin-probe args strict parse

Done: 2026-12-01. `parseProbeArgs` is exported from tools/sim/wall-pin-probe.ts; tests/repo/wall-pin-probe-args.test.ts covers it.

## Problem

`tools/sim/wall-pin-probe.ts` parsed `--seeds`, `--level` and `--p1 scripted:<n>` with bare `Number()`, so `--seeds abc` gave NaN and an empty report instead of an error.

## Proposed fix

Exported pure `parseProbeArgs(argv)`: numeric values must be digit-only and in range (seeds >= 1, levels 1..5). A bad value returns an error naming the flag; the CLI prints it plus usage and exits 2. The probe body now runs only when the file is the entry point, so tests can import the parser.

## Test

tests/repo/wall-pin-probe-args.test.ts: 'abc', '', '0', '-1', '1e2', '0x2', '1.5' for seeds, bad levels, bad scripted level, valid values and defaults.

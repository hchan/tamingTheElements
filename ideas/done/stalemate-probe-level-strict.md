---
status: done
added: 2026-12-01
---

# stalemate-probe --level strict parse

## Problem

`Number(values['ai-level'])` accepted '', '1e0', '0x2', ' 3' and any out-of-range value; `--team-size` was only compared with '2'.

## Proposed fix

Exported `parseIntFlag` / `parseProbeArgs` in tools/sim/stalemate-probe.ts: digits only, `--ai-level` 1..5 (range `arcadeLevel` accepts), `--team-size` 1..2. A bad value prints a usage error naming the flag and exits 2. The CLI body moved into `main()` behind an entry-point guard so tests can import the parser.

## Test

tests/repo/stalemate-probe-args.test.ts: 'x', '', '0', '9', '1e0', '0x2' and more rejected; valid levels and defaults accepted.

Done: strict parse landed (stalemate-probe-level-strict).

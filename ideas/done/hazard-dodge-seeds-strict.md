---
status: done
added: 2026-12-01
---

# hazard-dodge-probe --seeds strict parse

## Problem

`tools/sim/hazard-dodge-probe.ts` parsed `--seeds` with `Number(...)`, so `abc` (NaN, zero seeds run), `0`, `-1`, `1e2` and `0x2` were silently accepted. It is the only numeric flag in the arg block.

## Proposed fix

Exported pure `parseSeeds`: digit-only integer >= 1, default 32; otherwise it throws an error naming `--seeds`. The CLI prints it with usage and exits 2. The script body moved into `main()` behind an entry-point guard so the test can import the parser.

## Test

`tests/repo/hazard-dodge-probe-args.test.ts`: abc, empty, 0, -1, 1e2, 0x2, 1.5, leading space reject; 8 and 32 accept; absent gives 32.

Done: parser and test landed (hazard-dodge-seeds-strict).

---
status: done
added: 2026-12-01
---

# footsie-probe --seeds strict parse

## Problem

`tools/sim/footsie-probe.ts` took `--seeds`, `--races` and `--team-size` through `Number(...)`, so `-1`, `abc`, `''`, `1e2` and `0x2` were accepted (NaN or odd counts, silently empty runs).

## Proposed fix

Exported pure `parsePositiveInt(flag, raw)`: digits only, integer >= 1, else an error naming the flag. The CLI turns it (and node's own option-value errors) into a usage message and exit 2. `--team-size` must also be 1 or 2. The CLI body moved into `main()` behind an entry-point guard so tests can import the module.

## Test

`tests/repo/footsie-probe-args.test.ts`: 'abc', '', '0', '-1', '1e2', '0x2', '1.5', ' 3' throw naming `--seeds`; '3' and '12' parse.

Done: 2026-12-01, strict parser plus exit 2 in tools/sim/footsie-probe.ts.

---
status: done
priority: low
added: 2026-12-14
---

# Verify the arcade-pan KO timeout fix with repeat PC runs

## Problem

Commit eaa96c434 raised the arcade-pan KO polls to 30 s and the describe timeout to 180 s after the KO zoom spec timed out under PC load. One green run proves little for a flake, so the fix needed repeat runs before and after.

## Proposed fix

No spec change. Run `pnpm e2e -- tests/e2e/arcade-pan.spec.ts --repeat-each 5` through the PC router on main (with the fix) and on the pre-fix spec (`git show eaa96c434^:tests/e2e/arcade-pan.spec.ts` staged over the file), and record both counts.

## Test

- After fix (HEAD afadf1f): 35 passed, 0 failed (7 tests x 5), 8m24s. e2e ran on: PC (queue job raw-20261214-174117-short-979913, short lane, sha 6b0a8e8 = snapshot of HEAD afadf1f) -> exit 0.
- Before fix (spec from eaa96c434^): 35 passed, 0 failed, 7m36s. e2e ran on: PC (queue job raw-20261214-175807-short-97286c, short lane, sha 987531f). The router exited 99 only because the snapshot sha differs from HEAD (modified spec); the results are valid for the old spec.

Both runs were green on a PC with load around 10-16, so 5 repeats did not reproduce the original timeout on the old spec either. The fix is not disproved, but these runs do not prove it; the flake only shows under heavier PC load.

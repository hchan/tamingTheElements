---
status: done
added: 2026-12-02
---

# coord:tick: a failing step must always show a red detail line

## Problem

`tools/ci/coord-tick.ts` line 115: when `nightly:install --check` exits 3, only output lines matching `^RED nightly-install: ` are pushed. If the step exits 3 with other or empty output (crash message, changed format), no detail line is produced and the failure is invisible in the 5-line summary. Also the SLO step (line 122) reports a timeout as `ACTION SLO exit 1`, without the step name TIMEOUT label the other steps get.

## Proposed fix

Exit 3 with no `RED nightly-install:` line falls back to the generic `RED nightly:install --check (exit 3): <last line>`. A timed-out SLO step shows `RED slo:check TIMEOUT ...` via `redLine`.

## Test

tests/repo/coord-tick.test.ts: install exit 3 with unparseable output and with empty output gives a RED line naming the step and exit; SLO timedOut gives a TIMEOUT line. Fails on main.

---
status: done
added: 2026-12-02
---

# A nightly that is never submitted or loses its PC job raises no alarm

## Problem

When the nightly precheck failed (not submitted) or the PC job died before its report (exit 93 job lost, 425 MB free RAM), only a status file changed. The coordinator Monitor on `~/claudetmp/pc-gate-notify.log` saw nothing.

## Proposed fix

New pure `tools/ci/nightly-alarm.ts` (formatting plus an injectable writer, default appends to the notify file, never throws, no banners). `nightly-e2e.ts` calls it at the precheck-fail site in `submit` (`RED stage=nightly not-run: precheck failed at <sha>`) and where `collect` finds no report (`RED stage=nightly lost: exit <code> (...free RAM <n> MB)`). Lines contain `RED`, which the Monitor grep matches.

## Test

`tests/repo/nightly-alarm.test.ts`: precheck fail gives one RED line, exit 93 gives one RED line with the code, a pass gives none. Fails without the nightly-e2e.ts change (2 of 4 red).

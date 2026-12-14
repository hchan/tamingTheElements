---
status: done
priority: low
added: 2026-12-14
---

# console-filter in specs batch b

## Problem

super-band, element-marks and audio-mute each collected console messages with their own unfiltered `page.on('console', ...)`, so a transient `Failed to load resource: net::ERR_NETWORK_CHANGED` failed them even though the shared filter in tests/e2e/parity/console-filter.ts already ignores it.

## Proposed fix

Route each collector through the shared filter: element-marks and audio-mute use `isCollectedConsoleMessage`; super-band keeps its own error-only rule and adds `!isIgnoredConsoleError`. Assertions are unchanged.

## Test

`corepack pnpm e2e -- tests/e2e/super-band.spec.ts tests/e2e/element-marks.spec.ts tests/e2e/audio-mute.spec.ts` on the PC, plus eslint and typecheck. The filter itself is unit-tested in tests/repo/e2e-console-filter.test.ts.

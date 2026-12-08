---
status: done
added: 2026-11-30
---
# nightly:diagnose review minors (round 1)

- `tools/ci/nightly-diagnose.ts` (about lines 522-524): a git failure returns 0 (reads as "nothing to do"); should report unavailable.
- Slot `fixLog` path (`~/Library/Logs/dev.tte.nightly-diagnose.log`) should be derived from the plist StandardOutPath, not hardcoded.
- `tools/ci/nightly-diagnose-slot.ts`: `(rc ?? 1) || 1` is hard to read; name it.

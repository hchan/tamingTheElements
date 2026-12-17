---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# Signature traps: pin which one has no flag

The doc lists twelve signature traps; arcade-traps.ts has a `*_ENABLED` flag for eleven (the earlier test map missed
`GNARLROOT_ENABLED`). Only Mote Swarm (Wispera) has no flag. `tests/repo/signature-traps-doc-flags.test.ts` now requires
the doc to say "Not yet flagged (no *_ENABLED flag): Mote Swarm." and every doc trap to be flagged or named flagless.

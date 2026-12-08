---
status: done
added: 2026-11-30
size: S
sim: no
---

# nightly:diagnose exit 22 in the rule text

`nightly:diagnose` exits 22 (`EXIT_UNAVAILABLE`, git itself failed) since nightly-diagnose-minors-2, but coordinator-loop rule 1, docs/PROCESS-FLOW.md, the nightly-diagnose.ts header and the slot header name only 20/21/0. 22 means unavailable: state unknown, treat as not-run, report it, never as fine, launch no brief. A repo test pins that each doc naming exit 21 also names 22.

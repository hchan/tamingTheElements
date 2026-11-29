---
status: idea
added: 2026-11-29
sim: no
size: small
---

# responsive.spec "menu, help, garrison and battle fit the viewport" red again

Nightly full run at c4cabb0 (2026-11-29) failed it, unrecorded. ideas/done/responsive-spec-flaky-under-load added a `toPass` retry on the canvas rect on 2026-11-28, so a different assertion or step probably fails now (help or garrison panel, not the canvas).

Work: run `pnpm e2e -- responsive` (router picks the machine), read the failing assertion in the raw report, fix the wait or the layout. If it only fails in the full run, record it in known-red (coordinator) with this file as the idea. Verify with repeat runs before and after.

Files: tests/e2e/responsive.spec.ts (and the screen CSS only if a real overflow).

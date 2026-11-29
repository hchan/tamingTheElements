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

## Progress (2026-11-29)

`pnpm e2e -- responsive` (PC, job 20261129-091648-full-94163c, main 459ecf388): the 8 "menu, help, garrison and battle fit the viewport" cases fail deterministically at the help step, `expect(links.length).toBe(6)` (received 7). Cause: `c0731cd68` (mount-sf-training-panel) added the Training link to HELP_LINKS in src/ui/screens/help.ts. Not load-related, not the canvas rect, not a layout overflow; the 8 canvas cases pass. The count assertion is being changed by the responsive-spec-help-links-count builder, so this idea makes no spec edit; close it once that lands and the spec is green.

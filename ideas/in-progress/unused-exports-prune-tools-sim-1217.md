---
status: in-progress
added: 2026-12-17
sim: no
priority: low
size: S
---
# Prune unused exports in tools/sim

Follow-up of [unused-exports-prune-tools-1216](../done/unused-exports-prune-tools-1216.md), which covered only tools/ci and tools/gen.
`git grep -w` over src, tests, tools, package.json, docs, ideas, .claude showed no reference outside the defining file for OVER_LINE and UNDER_LINE
(tools/sim/hard-spread-pure.ts), ROSTERS (tools/sim/ability-usage.ts) and BOARD_PAPER_AIS (tools/sim/board-paper.ts); each lost its `export`.
The `BoardPaperAi` type stays exported.

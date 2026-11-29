---
status: idea
added: 2026-11-29
sim: no
size: S
blocked-by: none
Files: tools/ci/nightly-fix-loop.ts
---

# Split tools/ci/nightly-fix-loop.ts (533 lines, over the 500 cap)

Only source file over 500 lines (measured 2026-11-29). Pure move: extract one cohesive group (for example the worktree prep and status-file writing) into a sibling module under tools/ci/, keep exports and behaviour byte-identical, ratchet any size-grandfather entry. Test: existing nightly-fix tests stay green; `pnpm nightly:fix --dry-run` output unchanged. Acceptance: file under 500 lines, `gate:commit` passes.

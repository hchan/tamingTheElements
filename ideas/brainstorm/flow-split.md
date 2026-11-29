---
status: idea
added: 2026-11-29
---

# Split src/game/app/flow.ts below 450 lines

Move-only split: put the constants and pure helpers into a helper beside flow-kit.ts and re-export them from the old module so imports stay unchanged. Add a test that the re-exports equal the new module's exports. Existing tests stay green; no behaviour change. Source: ~/claudetmp/plans/s-slices-3.md (planner 2026-11-29, line counts 483-500, no prior split commit).

Acceptance: file under 450 lines, gate:fast green. Claim docs/REPO-MAP.md first if a new file must be listed there.

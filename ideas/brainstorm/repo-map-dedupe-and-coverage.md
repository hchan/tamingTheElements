---
status: idea
added: 2026-12-12
priority: medium
---

# REPO-MAP: remove stale duplicate rows, list missing workflows and folders

All edits are in `docs/REPO-MAP.md` and `tests/repo/repo-map.test.ts` (shared file: one agent only). Follows [repo-map-docs-rows-dedupe](../done/repo-map-docs-rows-dedupe.md), which only covered the `docs/` rows.

1. **Duplicate rows.** Ten paths have an older row plus a newer fuller one: `.github/`, `src/core/sim/`, `src/core/agents/` (keep both the `AgentRng` and `ai.pN` facts), `src/core/replay/` (add `validate.ts`), `src/game/assets/`, `src/game/platform/storage/` (IndexedDB), `src/game/input/` (gamepad), `src/ui/` (three rows), `tests/`. Copy any fact only the old row has into the new one, then delete the old row; keep every link. Rows with a label after the path are separate; leave them.
2. **Workflows.** `.github/workflows/` has 8 files; `nightly.yml`, `nightly-fun-gates.yml` and `visual.yml` are not named. Add them with one line from each file's `name:`.
3. **Unmapped folders.** Add rows for `src/core/rng/`, `src/core/rules/`, `tools/bench/`, `tools/qa/` (descriptions from file headers; doc only, no code change).

- **Tests** (`repo-map.test.ts`): path cells are unique; every `.github/workflows` file name appears; every tracked `src/core/<d>/` and `tools/<d>/` folder appears.
- **Acceptance:** new cases fail before the edit and pass after; `grep -oE '^\| \`[^\`]+\` \|' docs/REPO-MAP.md | sort | uniq -d` prints nothing. Size S, no sim.

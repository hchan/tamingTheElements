---
status: done
added: 2026-12-29
priority: medium
sim: no
class: bug
---

# repo-guards-ignore-leftover-files-1229

Goal: a leftover gitignored file never turns a `tests/repo` guard red. Seen 2026-12-29: a leftover `out/fun-report.json`
failed `docs-planned-paths.test.ts`, and the merge queue refused a branch whose full PC check had passed.

## Outcome

`tests/repo/helpers/repo-files.ts` answers "is it in the repo" from `git ls-files` (tracked, or untracked and not ignored).
Fourteen test files had the fault, each confirmed with a harmless leftover: `out/fun-report.json`; `.DS_Store` under
`.claude/skills`, `war/`, `art/`, `public/assets/atlases` and `src/leftover/`; a `node_modules` file under
`tools/signal-relay`; a `__pycache__` file under `tools/ci`. They now use the helper. No sim or game code changed.

Test: `tests/repo/docs-planned-paths.test.ts` (ignored leftover passes; a tracked or new path called planned still fails).

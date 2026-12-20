---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Root docs claims drift (2026-12-17)

Checked CONTRIBUTING.md, SECURITY.md and ideas/README.md prose against the repo. All named pnpm scripts, linked docs and guard tests exist. Drifts fixed, pinned by `tests/repo/root-docs-claims.test.ts`:

- ideas/README.md said "Three folders" and listed four (epics added later).
- ideas/README.md front matter templates omitted the required `priority` line and the `epic` status.
- CONTRIBUTING.md check chain omitted `pnpm exec vitest run --project dom` (`pnpm test` runs only core and repo).

## Progress

- DONE slice: the three fixes and the test.

Closed 2026-12-19: shipped in faaaaaffa

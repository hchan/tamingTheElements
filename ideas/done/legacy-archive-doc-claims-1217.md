---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# docs/legacy ARCHIVE.md and home.md claims check

Checked both docs against the repo: tag `legacy-crafty-1.0` exists (279 war files, scenes.js and home.html in it),
`oracle:restore`, `test:oracle` and `assets:build` scripts exist, `tests/fixtures/legacy` exists, `.oracle/` is gitignored,
every cited path and link exists. No doc drift found. Added `tests/repo/legacy-archive-doc-claims.test.ts` (read-only git
calls); it fails when the tag name, file count, a script name or a cited path is changed in the doc.

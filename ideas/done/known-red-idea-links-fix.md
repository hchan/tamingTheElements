---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Known-red idea links fix

`tests/repo/known-red-ideas-exist.test.ts` failed for the cutin (lavax) and roster24-pick (zephra) entries: open entries pointing at a done idea need a `note`. Added the note to both entries in `tools/ci/known-red.json`.

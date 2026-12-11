---
status: done
priority: low
added: 2026-12-08
---
# Drop zip build entrypoints

Goal: delete the zip workflow, build script and the two package.json scripts (GitHub Pages only, owner 2026-11-19).

Done: deleted the zip workflow and build script, removed the `build:itch` and `e2e:itch` scripts, and dropped the now-dangling doc mentions (README, CLAUDE.md, DEPLOYMENT, TESTING, e2e-test skill). The Playwright config and spec dir belong to another slice.

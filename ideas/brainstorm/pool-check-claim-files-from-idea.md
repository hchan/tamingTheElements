---
status: idea
size: S
added: 2026-11-30
---
# pool:check --claim: read the file list from the idea's frontmatter

Coordinators pass `--files` by hand and sometimes record a wrong list, which then blocks other claims. Let `--claim <slug>` default `--files` to a `files:` frontmatter line (or the `Files:` sentence) in the idea file, and warn when neither exists. Files: tools/ci/pool-check.ts and its test. Test: an idea with `Files:` claims exactly those paths. No src/core. No laptop gates.

---
status: done
size: S
sim: no
added: 2026-11-30
---

# Builder result: atomic write and git root

`tools/ci/builder-result.ts` uses a non-atomic `writeFileSync` and a cwd-relative `.scratch` path, so a crash can leave a half-written result and running from a subdirectory writes to the wrong place. It also has no `builder:result` package script (needs an owner/shared claim on `package.json`).

**Acceptance:** the `.scratch` path is resolved from the git root, the file is written to a temp name and renamed, a test covers a run from a subdirectory, and `pnpm builder:result` exists in `package.json`.

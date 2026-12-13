---
status: done
added: 2026-12-13
priority: low
---

# Repo walk guards must not pass on an empty walk

`walkFiles` returns [] for a missing dir, so the idea-path and docs pnpm-script guards passed vacuously after a folder rename. Each now asserts a
minimum file count before scanning; `tests/repo/walk-files.test.ts` pins the missing-dir behaviour.

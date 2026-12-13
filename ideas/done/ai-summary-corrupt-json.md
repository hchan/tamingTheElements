---
status: done
added: 2026-12-13
priority: low
---

# ai-summary-corrupt-json

`load()` in tools/sim/ai-variety-summary.ts returned undefined on any error, so corrupt JSON read as `missing`. Now only ENOENT is missing; a parse or read error warns on stderr with the path, the verdict says `unreadable`, and the CLI exits 2.

- **Files:** tools/sim/ai-variety-summary.ts, tests/repo/ai-variety-summary.test.ts

---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# replay:verify: an unreadable path must not abort the run

`pnpm replay:verify a.json missing.json b.json` crashes with an uncaught ENOENT; b.json is never checked.
Fix: catch the read error in `main`, print `FAIL <file>: ERROR <message>`, count it, continue.
Test: tests/repo/replay-verify-main.test.ts.

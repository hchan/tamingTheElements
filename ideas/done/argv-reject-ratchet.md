---
status: done
added: 2026-12-13
priority: medium
---
# argv-reject-ratchet

Ratchet test `tests/repo/argv-unknown-flag-ratchet.test.ts` with baseline `tests/repo/fixtures/argv-unknown-flag.json`:
a tools/ script reading `process.argv` without a rejection helper fails unless in the baseline; a baseline file
that now rejects also fails, so the list only shrinks. Fix baseline scripts with `rejectArgs` (tools/assets/bake-rig-args.ts).

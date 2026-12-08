---
status: done
added: 2026-11-30
---
# Owed-reruns remove helper

A hand edit left a trailing comma in tools/ci/owed-reruns.json and turned main red. Added `removeOwed` and a `remove <spec>` CLI command in tools/ci/owed-reruns.ts (rewrites via JSON.stringify), a test, and a docs line in docs/TESTING.md.

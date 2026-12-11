---
status: done
sim: no
size: S
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part f)

Five tests defined their own root (shell-portability, gate-bgjob-registration, tools-ci-cli-referenced, jsonl-torn-lines, known-red-titles-exist). They now import `repoRoot` from helpers/repo-root instead, keeping the local name. tests/lint/core-bans.test.ts is left alone.

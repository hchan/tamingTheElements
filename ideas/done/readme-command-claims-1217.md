---
status: done
added: 2026-12-17
priority: low
---

# README command claims check

Checked README.md against the repo: scripts, links and paths were already correct (the README names no URL flags). Drift fixed: the player-facing "The game" section used Classic, Arcade and Capture; now Snag and Versus. New test `tests/repo/readme-command-claims.test.ts` pins the Scripts table rows and that section.

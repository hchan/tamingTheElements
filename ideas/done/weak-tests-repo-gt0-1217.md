---
status: done
added: 2026-12-17
priority: low
---
# Weak tests: toBeGreaterThan(0) in tests/repo

Replace bare `toBeGreaterThan(0)` count checks with exact values where the count is stable: full-review.js agent types, Phaser scene list.

Skipped: legacy manifest counts and splash-url count (grow with every art batch).

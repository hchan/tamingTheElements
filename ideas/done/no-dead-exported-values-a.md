---
status: done
sim: no
size: S
priority: low
added: 2026-12-16
---

# No dead exported values (a)

Scanned the first 15 non-test files of src/game (a11y/*, app/ai-concede-reading through app/board-cursor) with `git grep -w` per exported const/function/class. Every export is imported by another file or a test; nothing to remove. No source change.

---
status: done
priority: low
added: 2026-12-08
---

# Unexport file-local symbols in tools/ci

Goal: drop `export` from symbols used only inside their own file in tools/ci, proven by git grep.

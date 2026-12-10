---
status: done
priority: high
added: 2026-12-08
---

# Repoint links after the manual idea move

The manual move of audio-and-music and elemental-cleanse to done (idea-move-stale) left `brainstorm/` links in epics, docs and comments, which turned four tests/repo idea-link tests red on main. Links now point at `done/`. Lesson: use `idea-move-stale.ts` (rewrites links) instead of a bare `git mv`.

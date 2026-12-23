---
status: done
added: 2026-12-23
priority: low
---
# Stale hot-dot idea links in src/core comments

Once brainstorm-done-twin-triage-1223 moves hot-dot-abilities.md to ideas/done, two comments still cite ideas/brainstorm/hot-dot-abilities.md: src/core/flags.ts (line 48) and src/core/sim/systems/arcade/over-time.ts (line 13). Repoint them to ideas/done/hot-dot-abilities.md. Comment-only, but src/core is a risk row, so batch it with the next sim change.

## Outcome

Done. Every `ideas/<folder>/<slug>.md` path cited in src comments (and two test titles) now points at the file's current folder: 47 lines across 17 files under src/core, comment and string text only, no SIM_VERSION bump, goldens untouched. tests/repo/src-idea-paths.test.ts now scans all of src (it covered only src/game and src/ui) and fails on main with 47 missing paths.

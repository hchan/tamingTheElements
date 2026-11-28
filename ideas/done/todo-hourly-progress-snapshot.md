---
status: done
shipped: tools/ci/progress-snapshot.ts + tests/repo/progress-snapshot.test.ts (hourly JSONL under .scratch/; not wired to cron or package.json)
added: 2026-11-27
---

# Per-hour progress snapshot for the progress skill

- Goal: A script writes an hourly snapshot (merges, ideas moved to done, folder counts) that the progress-of-ideas skill reads, so history survives and the skill stays fast.
- Next step: Script appends one JSON line per hour to a gitignored .scratch or ~/claudetmp file from git log and ls ideas/*; the skill reads the file first and falls back to git. Run from the cron tick.
- Files likely touched: tools/coord/progress-snapshot.ts (new), .claude/skills/progress-of-ideas-getting-done-and-merges/SKILL.md, tests
- Size: S
- Sim-blocked: no
- Shared files: package.json, docs/REPO-MAP.md

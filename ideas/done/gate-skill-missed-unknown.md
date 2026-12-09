---
status: done
added: 2026-12-01
source: builder report
---

# Gate-commits skill: missed hours UNKNOWN is a red

`pc:greens --json` reports `missedHours: null` plus a `missedUnknown` string when the log of main cannot be read. The skill `.claude/skills/list-table-of-last-gate-commits/SKILL.md` step 3 must print "missed daytime hours: UNKNOWN (RED: <missedUnknown>)" and never show 0. Pinned by tests/repo/gate-commits-skill.test.ts.

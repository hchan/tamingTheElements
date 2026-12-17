---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# Epic slice status drift (1217)

Epic slice lines in ideas/epics/*.md must not say "(in progress)" or "(open)" for an idea that lives in ideas/done.

- Fixed 4 stale tags in abilities-ai-and-balance-followups.md.
- tests/repo/ideas-epic-slice-status.test.ts pins those 4 and ratchets the remaining 32 slugs down.
- Next: strip the remaining 32 stale tags across the epics, then lower the ratchet to 0.

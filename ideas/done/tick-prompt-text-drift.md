---
status: done
added: 2026-12-01
sim: no
size: small
---

# Cron tick prompt comes from one pinned file

Problem: the cron tick prompt still says "toward 10" and names chain scripts; .claude/rules/coordinator-loop.md says 15 and mq-add.
Fix: keep the tick prompt text in one in-repo file and have the cron read it.
Test: a tests/repo test pins the prompt builder count and script names against coordinator-loop.md (fails today: 10 vs 15).

## Progress

Done: canonical prompt in .claude/tick-prompt.md (15 builders, mq-add.sh, no chain scripts); tests/repo/tick-prompt.test.ts pins target count, mq-add.sh, pc:gate tick and never push against coordinator-loop.md. The cron should paste or read that file.

---
status: done
added: 2026-11-30
sim: no
size: S
---

# builder-report-fails-without-change-line

## Goal

The wp-implementer report template gains a required line "failing test confirmed without the change: yes/no", and bans `echo exit=$?` after a pipe (it reports tail's exit and gave a false green).

## Files

.claude/agents/wp-implementer.md (shared file: one agent only).

## Acceptance

The template contains the required line and the ban; a repo test or grep confirms it. `gate:fast` green.

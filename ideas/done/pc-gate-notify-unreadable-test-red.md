---
status: done
added: 2026-12-02
---

# pc-gate-notify unreadable-status test red

## Problem
tests/repo/pc-gate-notify.test.ts "unreadable status file > writes one RED unreadable line per state change" was red on main: its recovery step wrote `{}` and expected no line, but status-problem-accepts-missing-state made a status without `state` a problem (`missing state`).

## Fix
Test drift: the recovery fixture is now `{"state":"GREEN"}`. Code unchanged (the new behaviour is intended).

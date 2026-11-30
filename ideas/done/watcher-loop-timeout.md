---
status: done
added: 2026-11-30
priority: high
sim: no
size: S
---

# Watcher loop timeout

## Problem

Nine background `until ... ; do sleep N; done` shells ran up to 9 hours on 2026-11-30 because the signal they waited on never came. A bare `until` has no timeout.

## Fix

`tools/ci/wait-until.sh --timeout SEC --interval SEC -- <test command>`: loops until the command succeeds; exit 0 on success, 124 on timeout with a one-line message; default timeout 1200 s, max 3600 s. Document in `.claude/agents/wp-implementer.md`, `.claude/rules/wait-loops.md` and `docs/TESTING.md`: every wait loop uses it, never a bare `until`.

## Test

`tests/repo/wait-until.test.ts` runs the helper (success, timeout 124, clamp) and scans `.claude/**` and `docs/**` for a bare `until ... do sleep` instruction (the helper's own text is allow-listed).

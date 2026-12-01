---
status: done
size: S
sim: no
added: 2026-11-30
---

# Bare-sleep hook false positives

The PreToolUse bare-sleep-loop hook (`.claude/hooks/bare-sleep-loop.mjs`) blocks an unquoted word `sleep` in a loop body such as `... | grep sleep`, though nothing sleeps. Its quote scanner can also pair quotes wrongly when a single-quoted string contains a `"`, which hides or exposes a loop. Separately, `.claude/hooks/*.mjs` is ignored by eslint, so none of this is linted.

**Acceptance:** tests cover both cases (`grep sleep` in a loop body is allowed; a single-quoted string holding a `"` does not change the verdict on a real sleep loop), the quote scanner is fixed, and `.claude/hooks/*.mjs` is linted or the ignore is justified in a comment.

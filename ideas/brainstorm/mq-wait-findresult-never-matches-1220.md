---
status: idea
added: 2026-12-20
priority: low
class: process
---

# mq-add.ts --wait never matches a real runner line

`findResult` in `tools/ci/mq-wait-pure.ts:21` requires the line to end right after `rc=N` (`/^mq: (\S+) rc=(\d+)\s*$/`), but real runner lines add ` markers=N` (and why/red suffixes), so it never matches. It also returns the first match, not the last, so a requeued branch would report a stale result. Fix: drop the end anchor (`\b` after the digits) and keep the last match. Test with a real-format line. Not fixed in mq-drop-helper-1220.

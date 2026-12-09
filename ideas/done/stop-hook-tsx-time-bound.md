---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Stop hook: bound the total tsx time under the 10 s hook timeout

The Stop hook has a 10 s timeout in .claude/settings.json. stop-agent-pool.sh runs up to four 5 s alarm-wrapped tsx calls plus an unbounded `--disk` call, so it can exceed 10 s; on timeout the harness allows the stop and the pool-low order is lost.

Fix: wrap the `--disk` call in the same alarm and add a `$SECONDS` deadline that skips the optional disk and queue-depth notes late, so the worst case still blocks (exit 2, 'Agent pool low') under 10 s. Test: a fake tsx that sleeps 30 s.

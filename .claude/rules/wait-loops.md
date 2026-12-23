# Wait loops (owner, 2026-11-30)

Nine bare shell wait loops leaked for up to 9 hours when the signal they waited on never came.

Prefer a background-job notification (coordinator-loop rules 2 and 7: no polling or sleeping). When a wait cannot be a notification, use the bounded helper, foreground or background:

`sh tools/ci/wait-until.sh --timeout SEC --interval SEC -- <test command>`

It exits 0 when the command succeeds and 124 on timeout (default 1200 s, max 3600 s; interval max 300 s; a hanging probe is killed at the timeout). Treat 124 as a result to report, not something to retry in a new loop. Never write a bare shell `until` or `while` loop that sleeps; `tests/repo/wait-until.test.ts` fails on one in `.claude/` or `docs/`.

Inside an agent's own worktree (directory name starting `agent-`) the helper refuses (exit 3, one stderr line) unless `TTE_WAIT_UNTIL_OK=1` is set; builders do not start helpers (a leftover one pings the coordinator), and the coordinator's paths are unaffected.

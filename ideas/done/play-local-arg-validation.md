---
status: done
added: 2026-12-13
priority: low
---

# play-local.sh argument validation

`tools/dev/play-local.sh --help`, `-h` or a mistyped mode such as `prview` fell into the dev-server branch (started a server, opened a browser), and a
non-numeric port went straight to lsof/pnpm. Now `-h|--help` prints usage and exits 0, only `dev|preview` are accepted and the port must be numeric
(usage to stderr, exit 2). Test: `tests/repo/dev-shell-scripts.test.ts`.

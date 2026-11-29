---
status: done
added: 2026-11-28
---
# Nightly red "no keyboard trap on #help" does not reproduce

Checked 2026-11-28 on main 5a60d3158 (worktree HEAD reset to main): `pnpm e2e -- tests/e2e/keyboard.spec.ts -g "no keyboard trap on #help"` passed (1 passed, 931 ms).
`e2e ran on: PC (job 20261129-064720-short-cd3f27, short lane) -> exit 0`

Conclusion: already fixed by a later commit or a flake (single run, no repeat). No source change made. If it goes red again in the nightly, collect the trace for the failing run (Tab count vs `stops + 2`, lazy-loaded help content) before changing anything.

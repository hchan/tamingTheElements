---
status: done
added: 2026-12-01
sim: no
size: S
---

# pool:check --claim looks successful without node_modules

A builder reported that in a fresh worktree without node_modules `pnpm pool:check <slug> --sim no --claim` printed only `tsx: command not found` and exited 0, which every caller reads as "claim recorded".

Finding: the package.json script is a plain `tsx tools/ci/pool-check.ts` with no `||`, `;` or pipe. Reproduced in this worktree with node_modules moved away: pnpm prints `tsx: command not found` and exits 1. So the swallow is in the caller layer (a `| tail`, or a background-task notice that reads as done), not in the script. Fix: pin the script shape with a repo test (no swallowing operators in any script, missing tsx gives non-zero), and document that a claim counts only on the printed `claim recorded` line plus exit 0.

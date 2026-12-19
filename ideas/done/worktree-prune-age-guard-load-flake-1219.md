---
status: done
added: 2026-12-19
priority: high
sim: no
---
# worktree-prune age-guard test flakes under load

`tests/repo/worktree-prune.test.ts:250` ("keeps a worktree created 90 min ago under the default 120 min guard, removes it at 60") failed in the nightly gate:commit at 4596634 (night 2026-12-18/19), which blocked the push together with a lint red. It passed 3/3 alone on main and in the nightly worktree, so it is load-dependent.

Fix: make the age check use an injected clock or fixed mtimes (no wall-clock race), add a repeat-run proof (20 runs under `--pool forks` with load), and keep the test failing on a real guard regression.
